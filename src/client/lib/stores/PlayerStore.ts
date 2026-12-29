import { writable, type Readable } from 'svelte/store';
import type { PlayerModel } from '../models/Player';
import { schaetzungStore } from './SchaetzungenStore';
import { chipStore } from './GameStore';
import type { MemberStatus } from '@poker-lib/enums/MemberStatus';
import StringHelper from '@poker-lib/utils/StringUtils';
import type { PlayerId } from '@poker-lib/message/OpaqueTypes';

interface PlayerStore extends Readable<PlayerModel[]> {
	addPlayer: (player: PlayerModel) => void;
	removePlayer: (playerId: PlayerId) => void;
	updatePlayer: (playerId: PlayerId, status: MemberStatus) => void;
	playerChangePage: (playerId: PlayerId, isOnPage: boolean) => void;
	setCameraMirrored: (playerId: PlayerId, mirrored: boolean) => void;
	reset: () => void;
}

function comparePlayerFn(player1: PlayerModel, player2: PlayerModel): number {
	return StringHelper.hashCode(player1.id) - StringHelper.hashCode(player2.id);
}

function createPlayerStore(): PlayerStore {
	const { subscribe, set, update } = writable<PlayerModel[]>([]);

	return {
		subscribe,
		addPlayer: (player: PlayerModel) => {
			update((x) => {
				x.push(player);
				return x.sort(comparePlayerFn);
			});

			schaetzungStore.addPlayer(player.id);
			chipStore.addPlayer(player.id);
		},
		removePlayer: (playerId: PlayerId) => {
			update((x) => {
				return x.filter((x) => x.id != playerId).sort(comparePlayerFn);
			});

			schaetzungStore.removePlayer(playerId);
			chipStore.removePlayer(playerId);
		},
		updatePlayer: (playerId: PlayerId, status: MemberStatus) =>
			update((x) => {
				const player = x.find((z) => z.id == playerId);
				if (player) {
					player.playerStatus = status;
				}
				return x;
			}),
		playerChangePage: (playerId: PlayerId, isOnPage: boolean) =>
			update((x) => {
				const player = x.find((z) => z.id == playerId);
				if (player) {
					player.isOnPage = isOnPage;
				}
				return x;
			}),
		setCameraMirrored: (playerId: PlayerId, mirrored: boolean) =>
			update((x) => {
				const player = x.find((z) => z.id == playerId);
				if (player) {
					player.cameraMirrored = mirrored;
				}
				return x;
			}),
		reset: () => set([])
	};
}

export const playerStore = createPlayerStore();
export const playerWhichHasControl = writable<string | null>(null);
export const minimumBet = writable<number>(0);
