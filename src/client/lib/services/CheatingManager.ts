import { App } from './GameManager';

const EVENTS = ['focus', 'blur', 'pageshow', 'pagehide'] as const;

/// Meldet dem Gamemaster, wenn ein Spieler die Spielseite verlässt, z.B. um die Antwort
/// zu googeln
export class CheatingDetector {
	private inView: boolean | null = null;
	private readonly listener = (ev: Event) => this.report(['focus', 'pageshow'].includes(ev.type));

	public registerHandlers(): void {
		EVENTS.forEach((event) => window.addEventListener(event, this.listener));
		this.report(document.hasFocus());
	}

	public unregisterHandlers(): void {
		EVENTS.forEach((event) => window.removeEventListener(event, this.listener));
	}

	private report(visible: boolean): void {
		// Ohne Anmeldung gibt es keine Verbindung, die Seite leitet dann zum Login weiter
		const socket = App.getInstance().Socket;
		if (!socket || this.inView === visible) {
			return;
		}

		this.inView = visible;
		socket.emit('REPORT_VISIBILITY_CHANGED', visible);
	}
}
