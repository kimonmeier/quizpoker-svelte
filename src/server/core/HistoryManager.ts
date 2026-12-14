import type { ServerToClientEvents } from '@poker-lib/message/ServerToClientEvents.ts';
import type { AppServer, AppSocket } from './SocketTypes.ts';
import type { GameCode } from '@poker-lib/message/OpaqueTypes.ts';

type EventType = keyof ServerToClientEvents;

type EventHistoryEntry = {
	event: EventType;
	args: unknown[];
};

/// Speichert alle Events eines Raums, damit später dazukommende Clients den Stand nachholen
export class HistoryManager {
	private readonly connection: AppServer;
	private eventHistory: Map<GameCode, EventHistoryEntry[]> = new Map();

	public constructor(connection: AppServer) {
		this.connection = connection;
	}

	public PublishHistory(socket: AppSocket, gameCode: GameCode): void {
		(this.eventHistory.get(gameCode) ?? []).forEach((element) => {
			// eslint-disable-next-line @typescript-eslint/no-explicit-any
			socket.emit(element.event, ...(element.args as any));
		});
	}

	public SendAndSaveToHistory<Ev extends EventType>(
		gameCode: GameCode,
		ev: Ev,
		...args: Parameters<ServerToClientEvents[Ev]>
	) {
		this.SaveToHistory(gameCode, ev, ...args);
		this.connection.to(gameCode).emit(ev, ...args);
	}

	public SaveToHistory<Ev extends EventType>(
		gameCode: GameCode,
		ev: Ev,
		...args: Parameters<ServerToClientEvents[Ev]>
	) {
		if (!this.eventHistory.has(gameCode)) {
			this.eventHistory.set(gameCode, []);
		}

		this.eventHistory.get(gameCode)?.push({ event: ev, args: args });
	}
}
