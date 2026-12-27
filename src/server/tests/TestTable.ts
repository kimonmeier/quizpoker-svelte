import { GameServer } from '@server/core/GameServer.ts';
import type { AppServer, AppSocket } from '@server/core/SocketTypes.ts';
import type { ClientToServerEvents } from '@poker-lib/message/ClientToServerEvents.ts';
import type { ServerToClientEvents } from '@poker-lib/message/ServerToClientEvents.ts';
import type { GameCode, PlayerId } from '@poker-lib/message/OpaqueTypes.ts';

type AnyHandler = (...args: unknown[]) => void;
type Middleware = (event: unknown[], next: (error?: Error) => void) => void;
type ServerEvent = keyof ServerToClientEvents;

/// Verbindung eines Clients im Speicher, ohne Netzwerk. Verhält sich wie ein socket.io-Socket,
/// soweit der Server ihn benutzt.
export class TestClient {
	public id!: PlayerId;
	public readonly rooms = new Set<string>();
	public readonly received: { event: string; args: unknown[] }[] = [];
	public readonly handshake: { auth: { token?: string } };

	private readonly handlers = new Map<string, AnyHandler[]>();
	private readonly middlewares: Middleware[] = [];

	public constructor(token?: string) {
		this.handshake = { auth: { token } };
	}

	public join(room: string): void {
		this.rooms.add(room);
	}

	public on(event: string, handler: AnyHandler): this {
		this.handlers.set(event, [...(this.handlers.get(event) ?? []), handler]);
		return this;
	}

	public use(middleware: Middleware): void {
		this.middlewares.push(middleware);
	}

	/// Server → Client
	public emit(event: string, ...args: unknown[]): void {
		this.received.push({ event, args });
	}

	/// Client → Server, läuft durch dieselbe Prüfung wie im echten Betrieb
	public send<E extends keyof ClientToServerEvents>(
		event: E,
		...args: Parameters<ClientToServerEvents[E]>
	): void {
		let rejected = false;
		this.middlewares.forEach((middleware) =>
			middleware([event, ...args], (error) => (rejected ||= error != null))
		);
		if (!rejected) {
			this.trigger(event, ...args);
		}
	}

	public disconnect(): void {
		this.rooms.clear();
		this.trigger('disconnect');
	}

	public eventsOf<E extends ServerEvent>(event: E): Parameters<ServerToClientEvents[E]>[] {
		return this.received
			.filter((x) => x.event == event)
			.map((x) => x.args as Parameters<ServerToClientEvents[E]>);
	}

	public last<E extends ServerEvent>(event: E): Parameters<ServerToClientEvents[E]> | undefined {
		return this.eventsOf(event).at(-1);
	}

	private trigger(event: string, ...args: unknown[]): void {
		this.handlers.get(event)?.forEach((handler) => handler(...args));
	}
}

/// Ein Spieltisch mit Gamemaster und Spielern. Die Sitzordnung folgt der Reihenfolge der Namen,
/// solange sie alphabetisch und einstellig sind.
export class TestTable {
	public readonly game: GameServer;
	public readonly gameMaster: TestClient;
	public readonly room: GameCode;
	private readonly clients: TestClient[] = [];

	public constructor(playerNames: string[], reconnectGracePeriodMs = 0) {
		this.game = new GameServer(this.createServer(), reconnectGracePeriodMs);

		this.gameMaster = this.connect('gamemaster', 'g'.repeat(32));
		let room: GameCode | undefined;
		this.gameMaster.send('GAME_MASTER_CONNECTING', 'Quizmaster', (_, code) => (room = code));
		this.room = room!;

		playerNames.forEach((name) => this.join(name));
	}

	public connect(id: string, token?: string): TestClient {
		const client = new TestClient(token);
		this.clients.push(client);
		client.id = this.game.connect(client as unknown as AppSocket, id as PlayerId);
		return client;
	}

	public join(name: string): TestClient {
		const client = this.connect(name, name.repeat(32));
		client.send('PLAYER_CONNECTING', name, this.room, () => {});
		return client;
	}

	public player(name: string): TestClient {
		return this.clients.findLast((x) => x.id == name)!;
	}

	public playQuestion(bigBlindPlayer: string, bigBlind = 100, answer = '1000'): void {
		this.gameMaster.send(
			'PLAY_QUESTION',
			this.room,
			bigBlindPlayer as PlayerId,
			bigBlind,
			'Frage',
			'Hinweis 1',
			'Hinweis 2',
			answer,
			'Meter'
		);
	}

	public get inControl(): string | null {
		return this.game.controlsManager.getPlayerInControl(this.room);
	}

	public get phase(): string | undefined {
		return this.gameMaster.last('DISPLAY_NEXT_PHASE')?.[0];
	}

	public get pot(): number | undefined {
		return this.gameMaster.last('CHANGE_POT')?.[0];
	}

	public chips(name: string): number {
		return this.game.playerManager.getChips(name);
	}

	private createServer(): AppServer {
		const send = (room: string, except: string[], event: string, args: unknown[]) =>
			this.clients
				.filter((x) => x.rooms.has(room) && !except.some((y) => x.rooms.has(y)))
				.forEach((x) => x.emit(event, ...args));

		return {
			to: (room: string) => ({
				emit: (event: string, ...args: unknown[]) => send(room, [], event, args),
				except: (except: string[]) => ({
					emit: (event: string, ...args: unknown[]) => send(room, except, event, args)
				})
			})
		} as unknown as AppServer;
	}
}
