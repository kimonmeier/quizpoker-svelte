import { browser } from '$app/environment';
import { writable, type Writable } from 'svelte/store';

/// Store, der seinen Wert im Browser speichert und nach einem Neuladen wieder hat
export function persisted<T>(key: string, initial: T): Writable<T> {
	const store = writable<T>(load(key, initial));

	if (browser) {
		store.subscribe((value) => {
			try {
				localStorage.setItem(key, JSON.stringify(value));
			} catch (error) {
				// Ohne Speicher, z.B. im privaten Modus, gilt der Wert nur bis zum Neuladen
				console.warn('Konnte nicht speichern:', key, error);
			}
		});
	}

	return store;
}

function load<T>(key: string, initial: T): T {
	if (!browser) {
		return initial;
	}

	try {
		const stored = localStorage.getItem(key);
		return stored === null ? initial : JSON.parse(stored);
	} catch {
		return initial;
	}
}
