import type { PlayerId } from '@poker-lib/message/OpaqueTypes.ts';
import { randomUUID } from 'node:crypto';

/// Ordnet einen geheimen Session-Token des Browsers einer Spieler-ID zu. So bleibt ein
/// Spieler nach einem Neuladen oder einem kurzen Verbindungsabbruch derselbe Spieler,
/// mit seinen Chips und seinem Platz im Raum.
export class SessionManager {
	private readonly gracePeriodMs: number;

	private sessions: Map<string, PlayerId> = new Map();
	private connected: Set<PlayerId> = new Set();
	private removalTimers: Map<PlayerId, ReturnType<typeof setTimeout>> = new Map();

	/// gracePeriodMs: so lange wartet der Server nach einem Verbindungsabbruch, bevor er den
	/// Spieler entfernt
	public constructor(gracePeriodMs: number) {
		this.gracePeriodMs = gracePeriodMs;
	}

	/// Gibt die Spieler-ID zur Verbindung zurück und ob eine bestehende Session fortgesetzt wird
	public open(
		token: unknown,
		newId: PlayerId = randomUUID() as PlayerId
	): { id: PlayerId; resumed: boolean } {
		const validToken = SessionManager.isValidToken(token) ? token : null;
		const existingId = validToken ? this.sessions.get(validToken) : undefined;

		// Eine Session, die noch verbunden ist, wird nicht übernommen. Sonst könnte z.B. ein
		// duplizierter Tab, der den Token mitkopiert, den Spieler im ersten Tab übernehmen.
		if (existingId && !this.connected.has(existingId)) {
			clearTimeout(this.removalTimers.get(existingId));
			this.removalTimers.delete(existingId);
			this.connected.add(existingId);
			return { id: existingId, resumed: true };
		}

		// Ein bereits vergebener Token wird für eine neue Session nicht noch einmal verwendet
		if (validToken && !existingId) {
			this.sessions.set(validToken, newId);
		}
		this.connected.add(newId);
		return { id: newId, resumed: false };
	}

	/// Startet nach einem Verbindungsabbruch die Wartezeit. Kommt der Spieler nicht zurück,
	/// wird onExpired aufgerufen. Mit immediately ohne Wartezeit, z.B. für Verbindungen,
	/// die nie einem Raum beigetreten sind.
	public close(id: PlayerId, onExpired: () => void, immediately = false): void {
		this.connected.delete(id);

		const expire = () => {
			this.removalTimers.delete(id);
			this.forget(id);
			onExpired();
		};

		if (immediately || this.gracePeriodMs <= 0) {
			expire();
			return;
		}

		this.removalTimers.set(id, setTimeout(expire, this.gracePeriodMs));
	}

	private forget(id: PlayerId): void {
		for (const [token, playerId] of this.sessions) {
			if (playerId === id) {
				this.sessions.delete(token);
			}
		}
	}

	/// Der Client erzeugt den Token mit crypto.randomUUID()
	private static isValidToken(token: unknown): token is string {
		return typeof token === 'string' && token.length >= 32 && token.length <= 64;
	}
}
