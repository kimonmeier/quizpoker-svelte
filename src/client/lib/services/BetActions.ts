import { derived, get, type Readable } from 'svelte/store';
import { chipStore } from '../stores/GameStore';
import { minimumBet, playerWhichHasControl } from '../stores/PlayerStore';
import type { ChipsModel } from '../models/Chips';
import { App } from './GameManager';
import { MINIMUM_RAISE_STEP } from '@poker-lib/GameConstants';
import type { PlayerId } from '@poker-lib/message/OpaqueTypes';

/// Setz-Logik der Spieler-Leiste

/// Der höchste Einsatz am Tisch. Wer weniger gesetzt hat, muss callen statt checken.
export const highestBet = derived(chipStore, (chips) =>
	Math.max(0, ...chips.map((x) => x.bet ?? 0))
);

export interface BetState {
	chips: ChipsModel | undefined;
	hasControl: boolean;
	canCheck: boolean;
	canCall: boolean;
	/// So viel kostet ein Call, bei zu wenig Chips den ganzen Rest
	callAmount: number;
	isCallAllIn: boolean;
	/// Raisen geht nur mit mehr Chips als dem höchsten Einsatz, sonst bleibt nur Call
	canRaise: boolean;
}

export function betStateOf(playerId: PlayerId | null | undefined): Readable<BetState> {
	return derived([chipStore, playerWhichHasControl, highestBet], ([chips, inControl, highest]) => {
		const own = chips.find((x) => x.playerId == playerId);
		const hasControl = playerId != null && inControl == playerId;
		const bet = own?.bet ?? 0;

		return {
			chips: own,
			hasControl,
			canCheck: hasControl && bet >= highest,
			canCall: hasControl && bet < highest,
			callAmount: Math.max(0, Math.min(highest, own?.chips ?? 0) - bet),
			isCallAllIn: (own?.chips ?? 0) <= highest,
			canRaise: hasControl && (own?.chips ?? 0) > highest
		};
	});
}

/// Rundet auf den Einsatzschritt ab und begrenzt den Betrag auf Mindest-Raise und eigene Chips.
/// Reichen die Chips nicht für den Mindest-Raise, wird es ein All-in.
export function clampRaise(raiseTo: number, chips: number): number {
	const stepped = Math.floor(raiseTo / MINIMUM_RAISE_STEP) * MINIMUM_RAISE_STEP;
	return Math.min(Math.max(stepped, get(minimumBet)), chips);
}

export const BetActions = {
	fold: () => App.getInstance().Socket.emit('FOLD'),
	check: () => App.getInstance().Socket.emit('CHECK'),
	call: () => App.getInstance().Socket.emit('CALL'),
	raise: (raiseTo: number) => App.getInstance().Socket.emit('RAISE', raiseTo)
};
