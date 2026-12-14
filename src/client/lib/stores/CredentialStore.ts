import type { PlayerId } from '@poker-lib/message/OpaqueTypes';
import { writable } from 'svelte/store';

export const isGamemaster = writable<boolean>(false);
export const gameMasterStreamId = writable<string | undefined>(undefined);
export const isLoggedIn = writable<boolean>(false);
export const currentPlayerId = writable<PlayerId>();
/// Gesetzt, wenn der Server die Session nach einem zu langen Verbindungsabbruch beendet hat
export const sessionLost = writable<boolean>(false);

const SESSION_TOKEN_KEY = 'quizpoker-session-token';
const JOINED_KEY = 'quizpoker-joined';

/// Geheimer Token, mit dem der Server den Spieler nach einem Neuladen wiedererkennt.
/// sessionStorage gilt pro Tab, so bleiben mehrere Tabs eigene Spieler.
export function getSessionToken(): string {
	let token = sessionStorage.getItem(SESSION_TOKEN_KEY);
	if (!token) {
		token = crypto.randomUUID();
		sessionStorage.setItem(SESSION_TOKEN_KEY, token);
	}
	return token;
}

/// Merkt sich, ob dieser Tab einem Raum beigetreten ist, damit er sich nach einem
/// Neuladen automatisch wieder verbindet
export function rememberJoined(joined: boolean): void {
	if (joined) {
		sessionStorage.setItem(JOINED_KEY, '1');
	} else {
		sessionStorage.removeItem(JOINED_KEY);
	}
}

export function hasJoined(): boolean {
	return sessionStorage.getItem(JOINED_KEY) === '1';
}
