import { Server } from 'socket.io';
import type { ClientToServerEvents } from '@poker-lib/message/ClientToServerEvents.ts';
import type { ServerToClientEvents } from '@poker-lib/message/ServerToClientEvents.ts';
import type { AppServer } from './SocketTypes.ts';
import { GameServer } from './GameServer.ts';

export class App {
	private readonly webSocket: AppServer;
	private readonly gameServer: GameServer;

	public constructor() {
		// Nach einem Verbindungsabbruch übernimmt der SessionManager den Spieler wieder.
		// connectionStateRecovery ist deshalb nicht nötig.
		this.webSocket = new Server<ClientToServerEvents, ServerToClientEvents, object, object>({
			// Hält die Verbindung auch ohne Spielaktionen offen. Viele Reverse Proxys schliessen
			// eine WebSocket-Verbindung nach 60 Sekunden ohne Daten.
			pingInterval: 10_000
		});
		this.gameServer = new GameServer(this.webSocket);
	}

	public startApp(): void {
		this.webSocket.on('connect', (socket) => {
			this.gameServer.connect(socket);

			socket.on('disconnect', (reason) => {
				console.log('Verbindung getrennt:', reason);
			});
		});

		const port = Number(Deno.env.get('PORT') ?? 3000);
		this.webSocket.listen(port);
		console.log('Websocket wurde gestartet auf Port', port);
	}

	public stopApp(): void {
		this.webSocket.close();
	}
}
