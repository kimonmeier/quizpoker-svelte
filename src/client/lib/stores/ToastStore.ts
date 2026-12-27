import { writable, type Readable } from 'svelte/store';
import { parseToastType, type ToastModel } from '../models/Toast';
import type { PlayerId } from '@poker-lib/message/OpaqueTypes';
import type { MemberAction } from '@poker-lib/enums/MemberAction';

interface ToastStore extends Readable<ToastModel[]> {
	addToast: (playerId: PlayerId, type: MemberAction, value?: number) => void;
}

function createToastStore(): ToastStore {
	const { update, subscribe } = writable<ToastModel[]>([]);

	return {
		subscribe,
		addToast: (playerId: PlayerId, type: MemberAction, value?: number) =>
			update((toasts) => {
				// Create a unique ID so we can easily find/remove it
				// if it is dismissible/has a timeout.
				const id = crypto.randomUUID();

				setTimeout(() => {
					update((toasts) => toasts.filter((x) => x.toastId != id));
				}, 10_000);

				// Pro Spieler zählt nur die neuste Aktion
				return [
					...toasts.filter((x) => x.playerId != playerId),
					{
						toastId: id,
						playerId: playerId,
						type: parseToastType(type),
						chips: value ?? 0
					}
				];
			})
	};
}

export const toastStore = createToastStore();
