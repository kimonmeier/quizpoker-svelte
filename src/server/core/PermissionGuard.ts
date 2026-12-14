import { FragenPhase } from '@poker-lib/enums/FragenPhase.ts';
import { MemberStatus } from '@poker-lib/enums/MemberStatus.ts';
import type { ClientToServerEvents } from '@poker-lib/message/ClientToServerEvents.ts';
import type { GameCode, PlayerId } from '@poker-lib/message/OpaqueTypes.ts';
import type { AppSocket } from './SocketTypes.ts';
import type PlayerManager from './PlayerManager.ts';
import type { ControlsManager } from './ControlsManager.ts';
import type BetManager from './BetManager.ts';

type EventName = keyof ClientToServerEvents;

const MAX_NAME_LENGTH = 40;

/// Gibt den Grund zurück, warum das Event abgelehnt wird, oder null, wenn es erlaubt ist
type Rule = (socket: AppSocket, uuid: PlayerId, args: unknown[]) => string | null;

/// Prüft jedes Event eines Clients, bevor es einen Manager erreicht.
/// Abgelehnte Events werden nicht ausgeführt und nur geloggt.
export class PermissionGuard {
	private readonly playerManager: PlayerManager;
	private readonly controlsManager: ControlsManager;
	private readonly betManager: BetManager;
	private readonly rules: Partial<Record<EventName, Rule>>;

	public constructor(
		playerManager: PlayerManager,
		controlsManager: ControlsManager,
		betManager: BetManager
	) {
		this.playerManager = playerManager;
		this.controlsManager = controlsManager;
		this.betManager = betManager;

		this.rules = {
			// Jede Verbindung darf genau einem Raum beitreten. Ein zweiter Login würde die Chips
			// zurücksetzen, und doppelte Einträge im Raum würden bei Side-Pots doppelt zählen.
			// Ohne Prüfung des Raums landete ein Tippfehler im Code in einem leeren Raum ohne
			// Gamemaster, und der Spieler wartete dort ohne Fehlermeldung.
			PLAYER_CONNECTING: (_, uuid, [name, room, callback]) =>
				this.notInRoomYet(uuid) ??
				this.roomExists(room) ??
				this.name(name) ??
				this.callback(callback),
			GAME_MASTER_CONNECTING: (_, uuid, [twitchName, callback]) =>
				this.notInRoomYet(uuid) ?? this.name(twitchName) ?? this.callback(callback),
			PUBLIC_CONNECTING: (_, uuid, [room, callback]) =>
				this.notInRoomYet(uuid) ?? this.roomExists(room) ?? this.callback(callback),
			SCHAETZUNG_ABGEBEN: (_, uuid) => this.player(uuid),
			// Nur Spieler melden, ob sie die Seite verlassen. Zuschauer und der Gamemaster
			// würden sonst als unbekannte Spieler beim Gamemaster auftauchen.
			REPORT_VISIBILITY_CHANGED: (_, uuid, [visible]) =>
				this.player(uuid) ?? (typeof visible === 'boolean' ? null : 'Ungültiger Wert'),
			RAISE: (_, uuid, [valueRaisedTo]) => this.onTurn(uuid) ?? this.raise(uuid, valueRaisedTo),
			CALL: (_, uuid) => this.onTurn(uuid),
			CHECK: (_, uuid) => this.onTurn(uuid),
			FOLD: (_, uuid) => this.onTurn(uuid),
			GIVE_PLAYER_CONTROLS: (socket, _, [room, playerId]) =>
				this.gameMaster(socket, room) ?? this.playerOfRoom(playerId, room),
			PLAY_QUESTION: (socket, _, [room, bigBlindPlayerId, bigBlindAmount]) =>
				this.gameMaster(socket, room) ??
				this.playerOfRoom(bigBlindPlayerId, room) ??
				this.amount(bigBlindAmount),
			UPDATE_PLAYER_CHIPS: (socket, _, [room, playerId, chips]) =>
				this.gameMaster(socket, room) ?? this.playerOfRoom(playerId, room) ?? this.amount(chips),
			UPDATE_PLAYER_EINSATZ: (socket, _, [room, playerId, einsatz]) =>
				this.gameMaster(socket, room) ?? this.playerOfRoom(playerId, room) ?? this.amount(einsatz),
			DRAW_WINNER: (socket, _, [room]) => this.gameMaster(socket, room),
			CHANGE_PHASE: (socket, _, [room, phase]) =>
				this.gameMaster(socket, room) ??
				(Object.values(FragenPhase).includes(phase as FragenPhase) ? null : 'Ungültige Phase'),
			CHANGE_AUTOMATIC_PHASE_CHANGING: (socket, _, [room]) => this.gameMaster(socket, room),
			GAME_MASTER_REVEAL_SCHAETZUNGEN_TO_CROWD: (socket, _, [room]) =>
				this.gameMaster(socket, room),
			GAME_MASTER_REVEAL_SCHAETZUNGEN_TO_PLAYERS: (socket, _, [room, playerId]) =>
				this.gameMaster(socket, room) ?? this.playerOfRoom(playerId, room)
		};
	}

	public registerSocket(socket: AppSocket, uuid: PlayerId): void {
		socket.use(([event, ...args], next) => {
			const rule = this.rules[event as EventName];
			const reason = rule?.(socket, uuid, args) ?? null;

			if (reason == null) {
				next();
				return;
			}

			// Wartet der Client auf eine Antwort, bekommt er eine leere, statt in den Timeout zu laufen
			const callback = args.at(-1);
			if (typeof callback === 'function') {
				callback(undefined);
			}

			next(new Error(`Event ${event} von ${uuid} abgelehnt: ${reason}`));
		});

		// Ohne diesen Handler gibt socket.io bei abgelehnten Events eine Warnung aus
		socket.on('error', (error) => console.warn(error.message));
	}

	private gameMaster(socket: AppSocket, room: unknown): string | null {
		return this.playerManager.isGameMaster(socket.id, room as GameCode)
			? null
			: 'Nur der Gamemaster dieses Raums darf das';
	}

	private playerOfRoom(playerId: unknown, room: unknown): string | null {
		return this.playerManager.getPlayerByUuid(playerId as PlayerId)?.roomCode === room
			? null
			: 'Spieler ist nicht in diesem Raum';
	}

	private roomExists(room: unknown): string | null {
		return typeof room === 'string' && this.playerManager.roomExists(room as GameCode)
			? null
			: 'Raum existiert nicht';
	}

	private name(name: unknown): string | null {
		if (typeof name !== 'string') {
			return 'Ungültiger Name';
		}

		const length = name.trim().length;
		return length > 0 && length <= MAX_NAME_LENGTH ? null : 'Name fehlt oder ist zu lang';
	}

	/// Events mit Antwort brauchen eine Callback-Funktion, sonst würde der Handler beim Aufruf werfen
	private callback(callback: unknown): string | null {
		return typeof callback === 'function' ? null : 'Callback fehlt';
	}

	private player(uuid: PlayerId): string | null {
		return this.playerManager.getPlayerByUuid(uuid) ? null : 'Kein Spieler';
	}

	private notInRoomYet(uuid: PlayerId): string | null {
		return this.playerManager.isInAnyRoom(uuid) ? 'Verbindung ist bereits in einem Raum' : null;
	}

	private onTurn(uuid: PlayerId): string | null {
		const player = this.playerManager.getPlayerByUuid(uuid);

		if (!player) {
			return 'Kein Spieler';
		}

		if (player.status != MemberStatus.ON) {
			return 'Spieler ist nicht mehr im Spiel';
		}

		if (this.controlsManager.getPlayerInControl(player.roomCode) != uuid) {
			return 'Spieler ist nicht am Zug';
		}

		return null;
	}

	private raise(uuid: PlayerId, valueRaisedTo: unknown): string | null {
		if (typeof valueRaisedTo !== 'number' || !Number.isFinite(valueRaisedTo)) {
			return 'Ungültiger Betrag';
		}

		const room = this.playerManager.getRoomCodeByPlayerId(uuid);
		if (!room) {
			return 'Kein Raum';
		}

		if (valueRaisedTo <= this.betManager.getHighestBet(room)) {
			return 'Ein Raise muss über dem höchsten Einsatz liegen';
		}

		// Unter dem Mindest-Raise ist nur ein All-in erlaubt
		const isAllIn = valueRaisedTo >= this.playerManager.getChips(uuid);
		if (valueRaisedTo < this.controlsManager.getMinimumRaiseTo(room) && !isAllIn) {
			return 'Raise liegt unter dem Mindesteinsatz';
		}

		return null;
	}

	private amount(value: unknown): string | null {
		return typeof value === 'number' && Number.isFinite(value) && value >= 0
			? null
			: 'Ungültiger Betrag';
	}
}
