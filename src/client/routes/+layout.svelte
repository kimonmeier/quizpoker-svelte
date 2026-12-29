<script lang="ts">
	import { App, getLoginPath } from '@client/lib/services/GameManager';
	import { hasJoined } from '@client/lib/stores/CredentialStore';
	import { browser } from '$app/environment';
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import '../app.css';
	import {
		backgroundMusicIntenseVolume,
		backgroundMusicStore,
		backgroundMusicStoreIntense,
		backgroundMusicVolume,
		soundEffectsStore,
		soundEffectsVolume
	} from '@client/lib/stores/SoundStore';
	import { Sound } from '@client/lib/components/sounds/Sound';
	import backgroundMusic from '$lib/assets/background_music.mp3';
	import backgroundMusicIntense from '$lib/assets/answer_music.mp3';
	import soundEffectMusic from '$lib/assets/sound_effect.mp3';

	$backgroundMusicStore = new Sound(backgroundMusic, backgroundMusicVolume, {
		loop: true
	});
	$backgroundMusicStoreIntense = new Sound(backgroundMusicIntense, backgroundMusicIntenseVolume, {
		loop: true
	});
	$soundEffectsStore = new Sound(soundEffectMusic, soundEffectsVolume, {
		loop: false
	});

	// Nach einem Neuladen verbindet sich der Tab wieder. Der Server erkennt ihn am
	// Session-Token und schickt Raum, Rolle und den aktuellen Spielstand.
	// Nicht erst in onMount: das läuft bei den Unterseiten früher, und der Cheating-Schutz
	// braucht dort schon eine Verbindung.
	if (browser && hasJoined()) {
		App.getInstance().startApp();
	}

	// Läuft nur beim Laden der Seite. Wer z.B. /gamemaster direkt öffnet, ist nicht angemeldet
	// und sah vorher eine leere Ansicht ohne Verbindung.
	onMount(() => {
		if (!hasJoined() && window.location.pathname != '/') {
			goto(getLoginPath(), { replaceState: true });
		}
	});
</script>

<slot></slot>
