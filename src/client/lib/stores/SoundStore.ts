import { writable } from 'svelte/store';
import { persisted } from './Persisted';
import type { Sound } from '../components/sounds/Sound';

export const backgroundMusicStore = writable<Sound>();
export const backgroundMusicStoreIntense = writable<Sound>();
export const backgroundMusicVolume = persisted<number>('quizpoker-volume-music', 0.4);
export const backgroundMusicIntenseVolume = persisted<number>('quizpoker-volume-intense', 0.3);
export const soundEffectsStore = writable<Sound>();
export const soundEffectsVolume = persisted<number>('quizpoker-volume-effects', 0.5);
