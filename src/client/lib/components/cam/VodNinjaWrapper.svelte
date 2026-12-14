<script lang="ts">
	import Icon from '@iconify/svelte';
	import { pushUrl, viewUrl } from '@client/lib/services/VdoNinja';

	let className = '';
	export { className as class };
	/// VDO.Ninja Stream-ID, vom Server vergeben
	export let streamId: string | null | undefined;
	/// true: die eigene Kamera senden (mit Vorschau), false: eine fremde Kamera anzeigen
	export let publish = false;
</script>

{#if streamId}
	{#if publish}
		<iframe
			allow="camera; microphone; autoplay; fullscreen"
			class="rounded-t-2xl aspect-video {className}"
			src={pushUrl(streamId)}
			title="Eigene Kamera"
		/>
	{:else}
		<iframe
			allow="autoplay; fullscreen"
			class="rounded-t-2xl aspect-video {className}"
			src={viewUrl(streamId)}
			title="Kamera"
		/>
	{/if}
{:else}
	<div class="rounded-t-3xl aspect-video flex items-center justify-center h-full w-full">
		<Icon icon="mdi:camera-off" height="80px" />
	</div>
{/if}
