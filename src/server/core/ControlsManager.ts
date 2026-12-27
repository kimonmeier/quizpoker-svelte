import type PlayerManager from './PlayerManager.ts';
import type { Player } from '@server/entities/Player.ts';
import type { QuizPokerEventBus } from '@server/eventbus/Events.ts';
import type BetManager from './BetManager.ts';
import type { BlindManager } from './BlindManager.ts';
import type { AppSocket } from './SocketTypes.ts';
import type { HistoryManager } from './HistoryManager.ts';
import { FragenPhase } from '@poker-lib/enums/FragenPhase.ts';
import { MemberStatus } from '@poker-lib/enums/MemberStatus.ts';
import type { GameCode, PlayerId } from '@poker-lib/message/OpaqueTypes.ts';
import { MINIMUM_RAISE_STEP } from '@poker-lib/GameConstants.ts';

type TurnTimer = {
	timeout: ReturnType<typeof setTimeout>;
	endsAt: number;
	totalSeconds: number;
};

export class ControlsManager {
	private readonly historyManager: HistoryManager;
	private readonly playerManager: PlayerManager;
	private readonly betManager: BetManager;
	private readonly blindManager: BlindManager;
	private readonly eventBus: QuizPokerEventBus;

	private currentPlayerInControl: Map<GameCode, PlayerId | null> = new Map();
	private lastPlayerToBet: Map<GameCode, PlayerId | null> = new Map();
	private bigBlindId: Map<GameCode, PlayerId | null> = new Map();
	/// Zeit pro Zug in Sekunden, ohne Eintrag oder mit 0 gibt es kein Zeitlimit
	private turnSeconds: Map<GameCode, number> = new Map();
	private turnTimers: Map<GameCode, TurnTimer> = new Map();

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

			this.startBettingRound(room);
		});
	}

	public deleteRoom(room: GameCode): void {
		this.stopTurnTimer(room);
		this.turnSeconds.delete(room);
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

	public getTurnSeconds(room: GameCode): number {
		return this.turnSeconds.get(room) ?? 0;
	}

	/// Eine neue Zeit gilt ab dem nächsten Zug. Ausschalten beendet auch den laufenden Timer.
	public setTurnSeconds(room: GameCode, seconds: number): void {
		this.turnSeconds.set(room, seconds);

		if (seconds == 0 && this.turnTimers.has(room)) {
			this.stopTurnTimer(room);
			this.historyManager.SendToRoom(room, 'TURN_TIMER', null, 0);
		}
	}

	/// Schickt einem dazugekommenen Client die restliche Zeit. Sie steht nicht in der History,
	/// weil sie dort veraltet wäre.
	public sendTurnTimer(socket: AppSocket, room: GameCode): void {
		const timer = this.turnTimers.get(room);
		if (timer) {
			socket.emit('TURN_TIMER', (timer.endsAt - Date.now()) / 1000, timer.totalSeconds);
		}
	}

	private startTurnTimer(room: GameCode, playerId: PlayerId): void {
		this.stopTurnTimer(room);

		const totalSeconds = this.getTurnSeconds(room);
		if (totalSeconds <= 0) {
			return;
		}

		const milliseconds = totalSeconds * 1000;
		const timeout = setTimeout(() => {
			this.turnTimers.delete(room);
			this.eventBus.emit('TURN-EXPIRED', { room, playerId });
		}, milliseconds);

		this.turnTimers.set(room, { timeout, endsAt: Date.now() + milliseconds, totalSeconds });
		this.historyManager.SendToRoom(room, 'TURN_TIMER', totalSeconds, totalSeconds);
	}

	private stopTurnTimer(room: GameCode): void {
		clearTimeout(this.turnTimers.get(room)?.timeout);
		this.turnTimers.delete(room);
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

		// In den übrigen Phasen startet PHASE-TRIGGERED die Setzrunde
		if (phase == FragenPhase.FRAGE) {
			this.startBettingRound(roomCode);
		}
	}

	/// Die Setzrunde beginnt bei dem Spieler, an dem auch ihr Ende gemessen wird. Ist er
	/// all-in oder nicht mehr im Spiel, übernimmt der nächste, der noch setzen kann.
	private startBettingRound(room: GameCode): void {
		this.takePlayerControls(room);

		const lastPlayerToBet = this.lastPlayerToBet.get(room);
		if (!lastPlayerToBet || !this.isBettingPossible(room)) {
			return;
		}

		const startPlayerId = this.canAct(this.playerManager.getPlayerByUuid(lastPlayerToBet))
			? lastPlayerToBet
			: this.findNextPlayerId(room, lastPlayerToBet);
		if (!startPlayerId) {
			return;
		}

		this.lastPlayerToBet.set(room, startPlayerId);
		this.givePlayerControls(room, startPlayerId);
	}

	/// Kann nur noch ein Spieler setzen, weil die anderen gefoldet haben oder all-in sind,
	/// gibt es für ihn höchstens noch einen offenen Einsatz zu callen
	private isBettingPossible(room: GameCode): boolean {
		const playing = this.playerManager.getPlayingPlayers(room);
		if (playing.length < 2) {
			return false;
		}

		const ableToAct = playing.filter((x) => this.canAct(x));
		return (
			ableToAct.length > 1 ||
			ableToAct.some(
				(x) => this.betManager.getBetValues(x.playerId) < this.betManager.getHighestBet(room)
			)
		);
	}

	public raise(roomCode: GameCode, playerId: PlayerId): void {
		this.lastPlayerToBet.set(roomCode, playerId);
		this.moveControlsForward(roomCode);
	}

	private givePlayerControls(room: GameCode, playerId: PlayerId): void {
		this.currentPlayerInControl.set(room, playerId);

		this.historyManager.SendAndSaveToHistory(
			room,
			'GIVE_PLAYER_CONTROLS',
			playerId,
			this.getMinimumRaiseTo(room)
		);
		this.startTurnTimer(room, playerId);
	}

	private takePlayerControls(room: GameCode): void {
		this.stopTurnTimer(room);

		const playerInControl = this.currentPlayerInControl.get(room);
		if (!playerInControl) {
			return;
		}

		// Vorher wurde hier die ganze Map aller Räume mitgeschickt statt der Spieler-ID
		this.historyManager.SendAndSaveToHistory(room, 'TAKE_PLAYER_CONTROLS', playerInControl);

		this.currentPlayerInControl.set(room, null);
	}

	public moveControlsForward(room: GameCode): void {
		const lastPlayerBetId = this.lastPlayerToBet.get(room);
		const currentPlayerId = this.currentPlayerInControl.get(room);
		this.takePlayerControls(room);

		if (this.playerManager.getPlayingPlayers(room).length <= 1) {
			return;
		}

		const startId = currentPlayerId ?? this.bigBlindId.get(room);
		const nextPlayerId = startId
			? this.findNextPlayerId(room, startId, lastPlayerBetId)
			: undefined;

		// Der Zug ist wieder bei dem Spieler angekommen, an dem das Rundenende gemessen wird
		if (!nextPlayerId) {
			this.eventBus.emit('TRIGGER-NEXT-PHASE', { room });
			return;
		}

		// Hat genau der Spieler gefoldet, an dem das Rundenende gemessen wird, übernimmt der
		// nächste Spieler diese Rolle. Sonst kommt die Runde nie mehr bei ihm an und endet nie.
		if (
			lastPlayerBetId &&
			lastPlayerBetId == currentPlayerId &&
			this.playerManager.getPlayerByUuid(lastPlayerBetId)?.status != MemberStatus.ON
		) {
			this.lastPlayerToBet.set(room, nextPlayerId);
		}

		this.givePlayerControls(room, nextPlayerId);
	}

	/// Vor dem Entfernen eines Spielers aufrufen, solange sein Platz am Tisch noch bekannt ist.
	/// War er am Zug, muss er vorher gefoldet haben.
	public playerLeaves(room: GameCode, playerId: PlayerId): void {
		if (this.lastPlayerToBet.get(room) == playerId) {
			this.lastPlayerToBet.set(room, this.findNextPlayerId(room, playerId, playerId) ?? null);
		}
	}

	/// Der nächste Spieler in Sitzordnung, der setzen kann. Mit untilId endet die Suche an
	/// dessen Platz, auch wenn er selbst nicht mehr setzen kann, z.B. nach einem All-in.
	private findNextPlayerId(
		room: GameCode,
		startId: PlayerId,
		untilId?: PlayerId | null
	): PlayerId | undefined {
		// Über die Sitzordnung aller Spieler laufen, auch der gefoldeten. Nur so findet man
		// nach einem Fold den richtigen Nachbarn: der gefoldete Spieler fehlt unter den
		// aktiven Spielern, und die Suche würde sonst bei Platz 0 neu anfangen.
		const seats = this.playerManager.getSeatOrder(room);
		const startIndex = seats.findIndex((x) => x.playerId == startId);

		for (let i = 1; i <= seats.length; i++) {
			const player = seats[(startIndex + i) % seats.length];

			if (untilId && player.playerId == untilId) {
				return undefined;
			}

			if (this.canAct(player)) {
				return player.playerId;
			}
		}

		return undefined;
	}

	/// Gefoldete, pleite und All-in-Spieler sind nicht mehr am Zug
	private canAct(player: Player | undefined): boolean {
		return (
			player?.status == MemberStatus.ON &&
			this.betManager.getBetValues(player.playerId) < this.playerManager.getChips(player.playerId)
		);
	}
}
