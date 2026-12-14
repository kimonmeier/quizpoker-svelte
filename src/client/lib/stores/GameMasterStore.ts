import { writable } from 'svelte/store';
import type { Frage } from '../models/Frage';
import type { PageEvent } from '../models/PageEvent';
import type { PlayerModel } from '../models/Player';
import { START_BIG_BLIND } from '@poker-lib/GameConstants';

export const gameMasterFrage = writable<Frage[]>([]);
export const gameMasterAutoChangePhase = writable<boolean>(true);
export const currentGameMasterFrage = writable<Frage | null>(null);
export const playerPageEvents = writable<PageEvent[]>([]);
export const bigBlindPlayer = writable<PlayerModel | null>(null);
export const bigBlindAmount = writable<number>(START_BIG_BLIND);
export const streamerName = writable<string | null>(null);
