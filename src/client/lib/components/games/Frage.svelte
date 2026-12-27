<script lang="ts">
	import { fly } from 'svelte/transition';

	export let title: string;
	export let highlight = false;
</script>

<div
	in:fly={{ duration: 700, x: 300 }}
	class="entry flex max-h-44 min-h-0 overflow-hidden rounded-2xl px-4 py-1.5 shadow-lg shadow-black
		{highlight ? 'bg-indigo-700' : 'bg-zinc-800'}"
>
	<div class="title shrink-0 text-sm {highlight ? 'text-indigo-100' : 'text-indigo-300'}">
		{title}
	</div>
	<div class="text min-h-0 overflow-y-auto text-balance text-center leading-snug">
		<slot />
	</div>
</div>

<style>
	/* Lange Texte bekommen mehr Höhe als kurze */
	.entry {
		flex: 1 1 auto;
		flex-direction: column;
		align-items: center;
		justify-content: center;
	}

	.text {
		width: 100%;
		scrollbar-width: none;
		font-size: clamp(1.125rem, 4.5cqw, 1.75rem);
	}

	/* Auf einem niedrigen Spielfeld steht der Titel neben dem Text statt darüber */
	@container board (max-height: 26rem) {
		.entry {
			flex-direction: row;
			gap: 0.75rem;
			padding-block: 0.25rem;
		}

		.title {
			width: 4.5rem;
		}

		.text {
			font-size: 1.05rem;
			line-height: 1.2;
			margin-right: 4.5rem;
		}
	}
</style>
