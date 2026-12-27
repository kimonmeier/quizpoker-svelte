import { writable, type Readable } from 'svelte/store';
import type { Schaetzung } from '../models/Schaetzung';
import type { PlayerId } from '@poker-lib/message/OpaqueTypes';

interface SchaetzungStore extends Readable<Schaetzung[]> {
	setSchaetzung: (playerId: PlayerId, schaetzung: number) => void;
	clearSchaetzungen: () => void;
	addPlayer: (playerId: PlayerId) => void;
	removePlayer: (playerId: PlayerId) => void;
	reset: () => void;
}

function createSchaetzungStore(): SchaetzungStore {
	const { update, subscribe, set } = writable<Schaetzung[]>([]);

	return {
		subscribe,
		reset: () => set([]),
		clearSchaetzungen: () => {
			update((x) => {
				x.forEach((schaetzung) => (schaetzung.schaetzung = undefined));

				return x;
			});
			ownSchaetzung.set(null);
		},
		setSchaetzung: (playerId: PlayerId, schaetzung: number) =>
			update((x) => {
				const entry = x.find((z) => z.playerId == playerId);
				if (entry) {
					entry.schaetzung = schaetzung;
				}

				return x;
			}),
		addPlayer: (playerId: PlayerId) => {
			update((x) => {
				x.push({ playerId });
				return x;
			});
		},
		removePlayer: (playerId: PlayerId) => {
			update((x) => x.filter((z) => z.playerId != playerId));
		}
	};
}

export const schaetzungStore = createSchaetzungStore();
/// Die eigene Schätzung, sobald der Server sie angenommen hat. Sie steht nicht im
/// schaetzungStore, denn dort zählt sie als für alle aufgedeckt.
export const ownSchaetzung = writable<number | null>(null);
