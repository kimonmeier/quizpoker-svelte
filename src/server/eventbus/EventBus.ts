/// Einfacher synchroner Event-Bus zwischen den Managern.
/// Listener laufen in der Reihenfolge ihrer Registrierung. Wirft ein Listener, wird der
/// Fehler geloggt und die übrigen Listener laufen trotzdem.
export class EventBus<Events extends object> {
	private readonly listeners = new Map<keyof Events, ((payload: never) => void)[]>();

	public on<E extends keyof Events>(event: E, listener: (payload: Events[E]) => void): void {
		this.listeners.set(event, [...(this.listeners.get(event) ?? []), listener]);
	}

	public emit<E extends keyof Events>(event: E, payload: Events[E]): void {
		for (const listener of this.listeners.get(event) ?? []) {
			try {
				(listener as (payload: Events[E]) => void)(payload);
			} catch (error) {
				console.error(`Fehler in einem Listener für ${String(event)}:`, error);
			}
		}
	}
}
