import { writable } from 'svelte/store';
import type { Frage } from '../models/Frage';
import { START_BIG_BLIND } from '@poker-lib/GameConstants';
import type { PlayerId } from '@poker-lib/message/OpaqueTypes';
import { persisted } from './Persisted';

/// Die vorbereiteten Fragen, sie bleiben auch nach einem Neuladen erhalten
export const gameMasterFragen = persisted<Frage[]>('quizpoker-fragen', []);
/// Beide Einstellungen kommen vom Server, siehe GAME_SETTINGS
export const automaticPhaseChanging = writable<boolean>(true);
export const turnSeconds = writable<number>(0);
export const nextBigBlindPlayerId = writable<PlayerId | null>(null);
export const nextBigBlindAmount = writable<number>(START_BIG_BLIND);
export const streamerName = writable<string | null>(null);
