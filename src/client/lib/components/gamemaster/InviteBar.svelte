<script lang="ts">
	import Icon from '@iconify/svelte';
	import { gameCode } from '@client/lib/stores/GameStore';

	const COPIED_MS = 2_000;

	let copied: string | null = null;
	let timeout: ReturnType<typeof setTimeout> | undefined;

	$: items = [
		{ label: 'Code', text: () => $gameCode ?? '' },
		{ label: 'Spieler-Link', text: () => `${window.location.origin}/?roomCode=${$gameCode}` },
		{
			label: 'Zuschauer-Link',
			text: () => `${window.location.origin}/?public=true&roomCode=${$gameCode}`
		}
	];

	async function copy(label: string, text: string) {
		try {
			await navigator.clipboard.writeText(text);
			copied = label;
			clearTimeout(timeout);
			timeout = setTimeout(() => (copied = null), COPIED_MS);
		} catch {
			// Ohne Zugriff auf die Zwischenablage lässt sich der Text hier von Hand kopieren
			prompt(label, text);
		}
	}
</script>

<div>
	<div class="text-sm text-zinc-400">Game Code</div>
	<div class="select-all text-2xl">{$gameCode ?? '–'}</div>
	<div class="mt-2 flex flex-wrap gap-2">
		{#each items as item}
			<button
				class="flex items-center gap-1.5 rounded-lg bg-zinc-700 px-3 py-1.5 text-sm hover:bg-zinc-600"
				on:click={() => copy(item.label, item.text())}
			>
				<Icon icon={copied == item.label ? 'mdi:check' : 'mdi:content-copy'} />
				{copied == item.label ? 'Kopiert' : `${item.label} kopieren`}
			</button>
		{/each}
	</div>
</div>
