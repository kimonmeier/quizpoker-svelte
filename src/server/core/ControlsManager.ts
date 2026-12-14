import type PlayerManager from './PlayerManager.ts';
import type { QuizPokerEventBus } from '@server/eventbus/Events.ts';
import type BetManager from './BetManager.ts';
import type { HistoryManager } from './HistoryManager.ts';
import { FragenPhase } from '@poker-lib/enums/FragenPhase.ts';
import { MemberStatus } from '@poker-lib/enums/MemberStatus.ts';
import type { BasicManager } from './BasicManager.ts';
import type { GameCode, PlayerId } from '@poker-lib/message/OpaqueTypes.ts';
import type { AppServer, AppSocket } from './App.ts';
import { MINIMUM_RAISE_STEP } from './Konst.ts';

export class ControlsManager implements BasicManager {
	private readonly historyManager: HistoryManager;
	private readonly server: AppServer;
	private readonly playerManager: PlayerManager;
	private readonly betManager: BetManager;
	private readonly eventBus: QuizPokerEventBus;

	private currentPlayerInControl: Map<GameCode, PlayerId | null> = new Map();
	private lastPlayerToBet: Map<GameCode, PlayerId | null> = new Map();
	private bigBlindId: Map<GameCode, PlayerId | null> = new Map();

	public constructor(
		historyManager: HistoryManager,
		eventBus: QuizPokerEventBus,
		betManager: BetManager,
		playerManager: PlayerManager,
		appServer: AppServer
	) {
		this.historyManager = historyManager;
		this.eventBus = eventBus;
		this.betManager = betManager;
		this.playerManager = playerManager;
		this.server = appServer;

		this.eventBus.registerToEvent({
			event: 'BIG-BLIND-SET',
			listener: (event) => {
				this.bigBlindId.set(event.payload.Room, event.payload.BigBlind);

				this.takePlayerControls(event.payload.Room);

				this.lastPlayerToBet.set(
					event.payload.Room,
					this.findNextPlayerId(event.payload.Room, this.bigBlindId.get(event.payload.Room)!)!
				);
			}
		});

		this.eventBus.registerToEvent({
			event: 'PHASE-TRIGGERED',
			listener: (event) => {
				if (event.payload.Phase == FragenPhase.FRAGE || event.payload.Phase == FragenPhase.PAUSE) {
					return;
				}

				if (this.lastPlayerToBet == null) {
					return;
				}

				this.givePlayerControls(event.payload.Room, this.lastPlayerToBet.get(event.payload.Room)!);
				this.lastPlayerToBet.set(
					event.payload.Room,
					this.currentPlayerInControl.get(event.payload.Room)!
				);
			}
		});
	}

	public registerSocket(socket: AppSocket, uuid: PlayerId): void {
		socket
			.on('GIVE_PLAYER_CONTROLS', (roomCode, playerId) =>
				this.givePlayerControlsByGameMaster(roomCode, playerId)
			)
			.on('CHANGE_PHASE', (roomCode, phase) => this.changePhase(roomCode, phase))
			.on('RAISE', () => this.raise(this.playerManager.getRoomCodeByPlayerId(uuid), uuid))
			.on('FOLD', () => this.fold(this.playerManager.getRoomCodeByPlayerId(uuid)))
			.on('CHECK', () => this.moveControlsForward(this.playerManager.getRoomCodeByPlayerId(uuid)))
			.on('CALL', () => this.moveControlsForward(this.playerManager.getRoomCodeByPlayerId(uuid)))
			.on('REPORT_VISIBILITY_CHANGED', (visible) => {
				this.server
					.to('game-master-' + this.playerManager.getRoomCodeByPlayerId(uuid))
					.emit('REPORT_VISIBILITY_CHANGED', uuid, visible);
			});
	}

	public getPlayerInControl(room: GameCode): PlayerId | null {
		return this.currentPlayerInControl.get(room) ?? null;
	}

	private givePlayerControlsByGameMaster(roomCode: GameCode, playerId: PlayerId): void {
		console.log('Controls SELECTED');
		const lastPlayerId = this.currentPlayerInControl.get(roomCode);
		this.takePlayerControls(roomCode);

		if (lastPlayerId != playerId) {
			this.givePlayerControls(roomCode, playerId);
		}
	}

	private changePhase(roomCode: GameCode, phase: FragenPhase): void {
		this.takePlayerControls(roomCode);

		if (phase == FragenPhase.PAUSE) {
			return;
		}

		if (this.playerManager.getPlayingPlayers(roomCode).length == 1) {
			return;
		}

		this.givePlayerControls(roomCode, this.lastPlayerToBet.get(roomCode)!);
		this.lastPlayerToBet.set(roomCode, this.currentPlayerInControl.get(roomCode)!);
	}

	private raise(roomCode: GameCode, playerId: PlayerId): void {
		this.lastPlayerToBet.set(roomCode, playerId);
		this.moveControlsForward(roomCode);
	}

	private fold(roomCode: GameCode): void {
		setTimeout(() => {
			if (this.playerManager.getPlayingPlayers(roomCode).length == 1) {
				this.takePlayerControls(roomCode);
			} else {
				this.moveControlsForward(roomCode);
			}
		}, 500);
	}

	private givePlayerControls(room: GameCode, playerId: PlayerId): void {
		this.currentPlayerInControl.set(room, playerId);

		this.historyManager.SendAndSaveToHistory(
			room,
			'GIVE_PLAYER_CONTROLS',
			playerId,
			this.betManager.getHighestBet(room) + MINIMUM_RAISE_STEP
		);
	}

	private takePlayerControls(room: GameCode): void {
		if (this.currentPlayerInControl == null) {
			return;
		}

		this.historyManager.SendAndSaveToHistory(
			room,
			'TAKE_PLAYER_CONTROLS',
			this.currentPlayerInControl
		);

		this.currentPlayerInControl.set(room, null);
	}

	private moveControlsForward(room: GameCode): void {
		let moveControlsForward = true;
		const lastPlayerBetId = this.lastPlayerToBet.get(room);
		const currentPlayerId = this.currentPlayerInControl.get(room);
		if (lastPlayerBetId && lastPlayerBetId == this.findNextPlayerId(room, currentPlayerId!)) {
			moveControlsForward = false;
		}

		const lastPlayerId = this.currentPlayerInControl.get(room);
		this.takePlayerControls(room);

		if (!moveControlsForward) {
			this.eventBus.dispatch({
				event: {
					type: 'TRIGGER-NEXT-PHASE',
					payload: room
				}
			});
			return;
		}

		if (this.playerManager.getPlayingPlayers(room).length == 1) {
			return;
		}

		const nextPlayerId = this.findNextPlayerId(room, lastPlayerId ?? this.bigBlindId.get(room)!);

		if (!nextPlayerId) {
			return;
		}

		// Hat genau der Spieler gefoldet, an dem das Rundenende gemessen wird, übernimmt der
		// nächste Spieler diese Rolle. Sonst kommt die Runde nie mehr bei ihm an und endet nie.
		if (
			lastPlayerBetId &&
			lastPlayerBetId == lastPlayerId &&
			this.playerManager.getPlayerByUuid(lastPlayerBetId)?.status != MemberStatus.ON
		) {
			this.lastPlayerToBet.set(room, nextPlayerId);
		}

		this.givePlayerControls(room, nextPlayerId);
	}

	private findNextPlayerId(room: GameCode, startId: PlayerId): PlayerId | undefined {
		// Über die Sitzordnung aller Spieler laufen, auch der gefoldeten. Nur so findet man
		// nach einem Fold den richtigen Nachbarn: der gefoldete Spieler fehlt unter den
		// aktiven Spielern, und die Suche würde sonst bei Platz 0 neu anfangen.
		const seats = this.playerManager.getSeatOrder(room);
		const startIndex = seats.findIndex((x) => x.playerId == startId);

		for (let i = 1; i <= seats.length; i++) {
			const player = seats[(startIndex + i) % seats.length];

			if (player.status != MemberStatus.ON) {
				continue;
			}

			// All-in Spieler sind nicht mehr am Zug
			const isAllIn =
				this.betManager.getBetValues(player.playerId) ===
				this.playerManager.getChips(player.playerId);
			if (isAllIn) {
				continue;
			}

			return player.playerId;
		}

		console.log('Something went wrong, no player found');
		return undefined;
	}
}
