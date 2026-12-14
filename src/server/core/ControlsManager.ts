import type PlayerManager from './PlayerManager.ts';
import type { QuizPokerEventBus } from '@server/eventbus/Events.ts';
import type BetManager from './BetManager.ts';
import type { BlindManager } from './BlindManager.ts';
import type { HistoryManager } from './HistoryManager.ts';
import { FragenPhase } from '@poker-lib/enums/FragenPhase.ts';
import { MemberStatus } from '@poker-lib/enums/MemberStatus.ts';
import type { GameCode, PlayerId } from '@poker-lib/message/OpaqueTypes.ts';
import { MINIMUM_RAISE_STEP } from '@poker-lib/GameConstants.ts';

export class ControlsManager {
	private readonly historyManager: HistoryManager;
	private readonly playerManager: PlayerManager;
	private readonly betManager: BetManager;
	private readonly blindManager: BlindManager;
	private readonly eventBus: QuizPokerEventBus;

	private currentPlayerInControl: Map<GameCode, PlayerId | null> = new Map();
	private lastPlayerToBet: Map<GameCode, PlayerId | null> = new Map();
	private bigBlindId: Map<GameCode, PlayerId | null> = new Map();

	public constructor(
		historyManager: HistoryManager,
		eventBus: QuizPokerEventBus,
		betManager: BetManager,
		blindManager: BlindManager,
		playerManager: PlayerManager
	) {
		this.historyManager = historyManager;
		this.eventBus = eventBus;
		this.betManager = betManager;
		this.blindManager = blindManager;
		this.playerManager = playerManager;

		this.eventBus.on('BIG-BLIND-SET', ({ room, bigBlind }) => {
			this.bigBlindId.set(room, bigBlind);
			this.takePlayerControls(room);
			this.lastPlayerToBet.set(room, this.findNextPlayerId(room, bigBlind) ?? null);
		});

		this.eventBus.on('PHASE-TRIGGERED', ({ room, phase }) => {
			if (phase == FragenPhase.FRAGE || phase == FragenPhase.PAUSE) {
				return;
			}

			this.giveControlsToLastPlayerToBet(room);
		});
	}

	public deleteRoom(room: GameCode): void {
		this.currentPlayerInControl.delete(room);
		this.lastPlayerToBet.delete(room);
		this.bigBlindId.delete(room);
	}

	/// Auf diesen Betrag muss ein Raise mindestens erhöhen: den höchsten Einsatz plus den
	/// Big Blind der Frage. Steigt der Big Blind, steigt also auch der Mindest-Raise.
	public getMinimumRaiseTo(room: GameCode): number {
		const raiseStep = Math.max(MINIMUM_RAISE_STEP, this.blindManager.getBigBlind(room));
		return this.betManager.getHighestBet(room) + raiseStep;
	}

	public getPlayerInControl(room: GameCode): PlayerId | null {
		return this.currentPlayerInControl.get(room) ?? null;
	}

	public givePlayerControlsByGameMaster(roomCode: GameCode, playerId: PlayerId): void {
		const lastPlayerId = this.currentPlayerInControl.get(roomCode);
		this.takePlayerControls(roomCode);

		if (lastPlayerId != playerId) {
			this.givePlayerControls(roomCode, playerId);
		}
	}

	public changePhase(roomCode: GameCode, phase: FragenPhase): void {
		this.takePlayerControls(roomCode);

		if (phase == FragenPhase.PAUSE) {
			return;
		}

		if (this.playerManager.getPlayingPlayers(roomCode).length == 1) {
			return;
		}

		this.giveControlsToLastPlayerToBet(roomCode);
	}

	/// Die Setzrunde beginnt bei dem Spieler, an dem auch ihr Ende gemessen wird
	private giveControlsToLastPlayerToBet(room: GameCode): void {
		const lastPlayerToBet = this.lastPlayerToBet.get(room);
		if (!lastPlayerToBet) {
			return;
		}

		this.givePlayerControls(room, lastPlayerToBet);
	}

	public raise(roomCode: GameCode, playerId: PlayerId): void {
		this.lastPlayerToBet.set(roomCode, playerId);
		this.moveControlsForward(roomCode);
	}

	public fold(roomCode: GameCode): void {
		if (this.playerManager.getPlayingPlayers(roomCode).length == 1) {
			this.takePlayerControls(roomCode);
		} else {
			this.moveControlsForward(roomCode);
		}
	}

	private givePlayerControls(room: GameCode, playerId: PlayerId): void {
		this.currentPlayerInControl.set(room, playerId);

		this.historyManager.SendAndSaveToHistory(
			room,
			'GIVE_PLAYER_CONTROLS',
			playerId,
			this.getMinimumRaiseTo(room)
		);
	}

	private takePlayerControls(room: GameCode): void {
		const playerInControl = this.currentPlayerInControl.get(room);
		if (!playerInControl) {
			return;
		}

		// Vorher wurde hier die ganze Map aller Räume mitgeschickt statt der Spieler-ID
		this.historyManager.SendAndSaveToHistory(room, 'TAKE_PLAYER_CONTROLS', playerInControl);

		this.currentPlayerInControl.set(room, null);
	}

	public moveControlsForward(room: GameCode): void {
		let moveControlsForward = true;
		const lastPlayerBetId = this.lastPlayerToBet.get(room);
		const currentPlayerId = this.currentPlayerInControl.get(room);
		if (
			lastPlayerBetId &&
			currentPlayerId &&
			lastPlayerBetId == this.findNextPlayerId(room, currentPlayerId)
		) {
			moveControlsForward = false;
		}

		const lastPlayerId = this.currentPlayerInControl.get(room);
		this.takePlayerControls(room);

		if (!moveControlsForward) {
			this.eventBus.emit('TRIGGER-NEXT-PHASE', { room });
			return;
		}

		if (this.playerManager.getPlayingPlayers(room).length == 1) {
			return;
		}

		const startId = lastPlayerId ?? this.bigBlindId.get(room);
		const nextPlayerId = startId ? this.findNextPlayerId(room, startId) : undefined;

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
