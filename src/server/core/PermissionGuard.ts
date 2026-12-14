import { FragenPhase } from '@poker-lib/enums/FragenPhase.ts';
import type { ClientToServerEvents } from '@poker-lib/message/ClientToServerEvents.ts';
import type { GameCode, PlayerId } from '@poker-lib/message/OpaqueTypes.ts';
import type { AppSocket } from './App.ts';
import type { BasicManager } from './BasicManager.ts';
import type PlayerManager from './PlayerManager.ts';

type EventName = keyof ClientToServerEvents;

/// Gibt den Grund zurück, warum das Event abgelehnt wird, oder null, wenn es erlaubt ist
type Rule = (socket: AppSocket, uuid: PlayerId, args: unknown[]) => string | null;

/// Prüft jedes Event eines Clients, bevor es einen Manager erreicht.
/// Abgelehnte Events werden nicht ausgeführt und nur geloggt.
export class PermissionGuard implements BasicManager {
	private readonly playerManager: PlayerManager;
	private readonly rules: Partial<Record<EventName, Rule>>;

	public constructor(playerManager: PlayerManager) {
		this.playerManager = playerManager;

		this.rules = {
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
			START_GAME: (socket, _, [room]) => this.gameMaster(socket, room),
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

	private amount(value: unknown): string | null {
		return typeof value === 'number' && Number.isFinite(value) && value >= 0
			? null
			: 'Ungültiger Betrag';
	}
}
