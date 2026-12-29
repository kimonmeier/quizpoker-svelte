<script lang="ts">
	import MirrorToggle from '../cam/MirrorToggle.svelte';
	import Modal from '../modal/Modal.svelte';
	import { currentPlayerId } from '@client/lib/stores/CredentialStore';
	import { playerStore } from '@client/lib/stores/PlayerStore';
	import {
		backgroundMusicIntenseVolume as intense,
		backgroundMusicVolume as music,
		soundEffectsVolume as effects
	} from '@client/lib/stores/SoundStore';
	import { videoActivated } from '@client/lib/stores/SettingStore';

	export let showModal: boolean;

	// Zuschauer haben keine Kamera
	$: isPlayer = $playerStore.some((x) => x.id == $currentPlayerId);
</script>

<Modal bind:showModal>
	<h1 slot="header" class="mb-3 font-bold">Einstellungen</h1>
	<div class="grid grid-cols-[auto_1fr] items-center gap-x-6 gap-y-4 py-5">
		<label for="volumeMusic">Musik</label>
		<input id="volumeMusic" type="range" bind:value={$music} min={0} max={1} step="0.005" />

		<label for="volumeIntense">Musik bei der Antwort</label>
		<input id="volumeIntense" type="range" bind:value={$intense} min={0} max={1} step="0.005" />

		<label for="volumeEffects">Soundeffekte</label>
		<input id="volumeEffects" type="range" bind:value={$effects} min={0} max={1} step="0.005" />

		<label for="videoActivated">Video-Hintergrund</label>
		<input id="videoActivated" type="checkbox" class="h-5 w-5" bind:checked={$videoActivated} />

		{#if isPlayer}
			<MirrorToggle />
		{/if}
	</div>
</Modal>
