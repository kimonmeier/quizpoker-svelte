<script lang="ts">
	import Icon from '@iconify/svelte';
	import { pushUrl, viewUrl } from '@client/lib/services/VdoNinja';
	import { cameraLabel } from '@client/lib/stores/SettingStore';

	/// VDO.Ninja Stream-ID, vom Server vergeben
	export let streamId: string | null | undefined;
	/// true: die eigene Kamera senden (mit Vorschau), false: eine fremde Kamera anzeigen
	export let publish = false;
	export let mirrored = false;
</script>

<!-- Füllt das umgebende Element aus. Die Kamera selbst ist darin immer genau 16:9, so gross wie
     möglich und zentriert. -->
<div class="area bg-zinc-900">
	{#if streamId}
		{#if publish}
			<iframe
				allow="camera; microphone; autoplay; fullscreen"
				class="cam"
				class:mirrored
				src={pushUrl(streamId, $cameraLabel)}
				title="Eigene Kamera"
			/>
		{:else}
			<iframe
				allow="autoplay; fullscreen"
				class="cam"
				class:mirrored
				src={viewUrl(streamId)}
				title="Kamera"
			/>
		{/if}
	{:else}
		<div class="cam flex items-center justify-center text-5xl text-zinc-500">
			<Icon icon="mdi:camera-off" />
		</div>
	{/if}
</div>

<style>
	.area {
		container-type: size;
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
		overflow: hidden;
	}

	.cam {
		width: min(100cqw, 100cqh * 16 / 9);
		height: min(100cqh, 100cqw * 9 / 16);
	}

	.mirrored {
		transform: scaleX(-1);
	}
</style>
