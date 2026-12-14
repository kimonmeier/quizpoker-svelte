import type PlayerManager from './PlayerManager.ts';
import { MemberStatus } from '@poker-lib/enums/MemberStatus.ts';
import type { QuizPokerEventBus } from '@server/eventbus/Events.ts';
import type { HistoryManager } from './HistoryManager.ts';
import { FragenPhase } from '@poker-lib/enums/FragenPhase.ts';
import type { BasicManager } from './BasicManager.ts';
import type { GameCode, PlayerId } from '@poker-lib/message/OpaqueTypes.ts';
import type { AppServer, AppSocket } from './App.ts';
import { PUBLIC_ROOM_CODE } from './Konst.ts';
import { NumberUtils } from '@poker-lib/utils/NumberUtils.ts';

export default class SchaetzungManager implements BasicManager {
	private readonly historyManager: HistoryManager;
	private readonly server: AppServer;
	private readonly eventBus: QuizPokerEventBus;
	private readonly playerManager: PlayerManager;

	private schaetzungen: Map<GameCode, Map<PlayerId, number>> = new Map();
	private correctAnswer: Map<GameCode, number | null> = new Map();
	private currentPhase: Map<GameCode, FragenPhase> = new Map();

	public constructor(
		historyManager: HistoryManager,
		eventBus: QuizPokerEventBus,
		playerManager: PlayerManager,
		server: AppServer
	) {
		this.historyManager = historyManager;
		this.eventBus = eventBus;
		this.playerManager = playerManager;
		this.server = server;

		this.eventBus.registerToEvent({
			event: 'PHASE-TRIGGERED',
			listener: (data) => {
				this.currentPhase.set(data.payload.Room, data.payload.Phase);

				if (data.payload.Phase == FragenPhase.RUNDE_1) {
					this.revealSchaetzungen(data.payload.Room);
				} else if (data.payload.Phase == FragenPhase.PAUSE) {
					this.schaetzungen.set(data.payload.Room, new Map());
				}
			}
		});

		// Jede neue Frage startet ohne Schätzungen, sonst bleibt die alte Schätzung von
		// Spielern stehen, die bei der neuen Frage nichts abgeben.
		this.eventBus.registerToEvent({
			event: 'NEXT-QUESTION',
			listener: (data) => this.schaetzungen.set(data.payload.Room, new Map())
		});
	}

	public registerSocket(socket: AppSocket, uuid: PlayerId): void {
		socket
			.on('SCHAETZUNG_ABGEBEN', (schaetzung) => this.schaetzungAbgeben(uuid, schaetzung))
			.on(
				'PLAY_QUESTION',
				(roomCode, bigBlindPlayerId, bigBlindAmount, question, hinweis_1, hinweis_2, answer) =>
					this.correctAnswer.set(roomCode, NumberUtils.parseAnswer(answer))
			)
			.on('DRAW_WINNER', (roomCode) => this.findWinner(roomCode))
			.on('GAME_MASTER_REVEAL_SCHAETZUNGEN_TO_CROWD', (roomCode) =>
				this.revealSchaetzungen(roomCode)
			)
			.on('GAME_MASTER_REVEAL_SCHAETZUNGEN_TO_PLAYERS', (roomCode, playerId) =>
				this.revealSchaetzungenToPlayers(roomCode, playerId)
			);
	}

	private schaetzungAbgeben(playerId: PlayerId, schaetzung: number): void {
		const roomCode = this.playerManager.getRoomCodeByPlayerId(playerId);

		if (typeof schaetzung !== 'number' || !Number.isFinite(schaetzung)) {
			console.log('Ungültige Schätzung ignoriert:', schaetzung, playerId);
			return;
		}

		if (this.playerManager.getPlayerByUuid(playerId)?.status != MemberStatus.ON) {
			console.log('Schätzung von Spieler ohne aktive Teilnahme ignoriert:', playerId);
			return;
		}

		// Schätzen darf man nur, solange die Frage läuft, also vor dem ersten Hinweis
		if (this.currentPhase.get(roomCode) != FragenPhase.FRAGE) {
			console.log('Schätzung ausserhalb der Fragephase ignoriert:', playerId);
			return;
		}

		const map = this.schaetzungen.get(roomCode) ?? new Map();

		// Eine abgegebene Schätzung kann nicht mehr geändert werden
		if (map.has(playerId)) {
			console.log('Zweite Schätzung ignoriert:', playerId);
			return;
		}

		map.set(playerId, schaetzung);

		this.schaetzungen.set(roomCode, map);

		console.log('Schaetzung recieved:', schaetzung, playerId, roomCode);

		this.server
			.to('game-master-' + roomCode)
			.emit('MEMBER_ISSUED_SCHAETZUNG', playerId, schaetzung);
	}

	private revealSchaetzungen(roomCode: GameCode): void {
		const currentlyPlayingClients = this.playerManager
			.getPlayersByRoom(roomCode)
			.filter((x) => x.status != MemberStatus.PLEITE)
			.map((x) => x.playerId);

		this.schaetzungen.get(roomCode)!.forEach((schaetzung, clientId) => {
			this.server
				.to(roomCode)
				.except(currentlyPlayingClients)
				.emit('MEMBER_ISSUED_SCHAETZUNG', clientId, schaetzung);
		});
	}

	private revealSchaetzungenToPlayers(roomCode: GameCode, playerId: PlayerId): void {
		const schaetzung = this.schaetzungen.get(roomCode)!.get(playerId);

		if (schaetzung == null) {
			throw new Error('No schaetzung found for player: ' + playerId);
		}

		this.server.to(roomCode).emit('MEMBER_ISSUED_SCHAETZUNG', playerId, schaetzung);
	}

	private findWinner(roomCode: GameCode): void {
		if (this.playerManager.getPlayingPlayers(roomCode).length == 1) {
			this.eventBus.dispatch({
				event: {
					type: 'PLAYER-WON-ROUND',
					payload: {
						Room: roomCode,
						Players: this.playerManager.getPlayingPlayers(roomCode).map((x) => x.playerId)
					}
				}
			});
			return;
		}

		// Ohne gültige Antwort lässt sich kein Gewinner bestimmen. Vorher gewann in diesem
		// Fall einfach der erste Spieler, der geschätzt hatte.
		if (!Number.isFinite(this.correctAnswer.get(roomCode))) {
			console.error('Antwort ist keine Zahl, es kann kein Gewinner bestimmt werden:', roomCode);
			return;
		}

		let winnerIds: PlayerId[] = [];
		let winnerNumber: number | null = null;

		Array.from((this.schaetzungen.get(roomCode) ?? new Map()).entries()).forEach((x) => {
			if (this.playerManager.getPlayerByUuid(x[0]) == null) {
				return;
			}

			if (this.playerManager.getPlayerByUuid(x[0]).status != MemberStatus.ON) {
				return;
			}

			if (winnerNumber == null) {
				winnerNumber = x[1];
				winnerIds = [x[0]];
				return;
			}

			const correctAnswer = this.correctAnswer.get(roomCode);

			let differenzeWinner = winnerNumber - correctAnswer!;
			let differenzeActualPlayer = x[1] - correctAnswer!;

			if (differenzeWinner < 0) {
				differenzeWinner *= -1;
			}

			if (differenzeActualPlayer < 0) {
				differenzeActualPlayer *= -1;
			}

			if (differenzeWinner == differenzeActualPlayer) {
				winnerIds.push(x[0]);
			} else if (differenzeWinner > differenzeActualPlayer) {
				winnerIds = [x[0]];
				winnerNumber = x[1];
			}
		});

		this.eventBus.dispatch({
			event: {
				type: 'PLAYER-WON-ROUND',
				payload: { Room: roomCode, Players: winnerIds }
			}
		});
	}
}
