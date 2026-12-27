import { writable, type Readable } from 'svelte/store';
import type { ChipsModel } from '../models/Chips';
import type { GameState } from '../models/Poker';
import type { RoundWinner } from '@poker-lib/message/ServerToClientEvents';
import type { GameCode, PlayerId } from '@poker-lib/message/OpaqueTypes';
import { FragenPhase } from '@poker-lib/enums/FragenPhase';
import { START_CHIPS } from '@poker-lib/GameConstants';

interface ChipsStore extends Readable<ChipsModel[]> {
	setChips: (playerId: PlayerId, chips: number) => void;
	setBet: (playerId: PlayerId, bet: number) => void;
	addPlayer: (playerId: PlayerId) => void;
	removePlayer: (playerId: PlayerId) => void;
	reset: () => void;
}

function createChipsStore(): ChipsStore {
	const { update, subscribe, set } = writable<ChipsModel[]>([]);

	return {
		subscribe,
		reset: () => set([]),
		setChips: (playerId: PlayerId, chips: number) => {
			update((x) => {
				const playerEntry = x.find((z) => z.playerId == playerId);

				if (!playerEntry) {
					return x;
				}

				playerEntry.chips = chips;

				return x;
			});
		},
		setBet: (playerId: PlayerId, bet?: number) => {
			update((x) => {
				const playerEntry = x.find((z) => z.playerId == playerId);

				if (!playerEntry) {
					return x;
				}

				playerEntry.bet = bet;

				return x;
			});
		},
		addPlayer: (playerId: PlayerId) => {
			update((x) => {
				x.push({ playerId, chips: START_CHIPS });
				return x;
			});
		},
		removePlayer: (playerId: string) => {
			update((x) => x.filter((z) => z.playerId != playerId));
		}
	};
}

export const chipStore = createChipsStore();

export const gameStateStore = writable<GameState>({
	currentPhase: FragenPhase.PAUSE,
	currentFrage: null
});
export const gamePot = writable<number>(0);

export interface Blinds {
	dealerId: PlayerId;
	smallBlindId: PlayerId;
	bigBlindId: PlayerId;
}
export const blinds = writable<Blinds | null>(null);

/// Zeitlimit des laufenden Zugs, endsAt in Millisekunden nach der Uhr dieses Browsers
export interface TurnTimer {
	endsAt: number;
	totalSeconds: number;
}
export const turnTimer = writable<TurnTimer | null>(null);

/// Die Gewinner der letzten Frage, solange sie gefeiert werden
export const roundWinners = writable<RoundWinner[]>([]);

export const gameCode = writable<GameCode | null>(null);
