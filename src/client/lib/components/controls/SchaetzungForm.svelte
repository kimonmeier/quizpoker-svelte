<script lang="ts">
	import { tick } from 'svelte';
	import { App } from '@client/lib/services/GameManager';

	export let einheit: string | undefined;

	let value: number | null = null;
	/// Vor dem Abgeben einmal nachfragen, weil sich eine Schätzung nicht mehr ändern lässt
	let confirming = false;
	let input: HTMLInputElement | undefined;
	let confirmButton: HTMLButtonElement | undefined;

	async function askToConfirm() {
		if (value == null) {
			return;
		}
		confirming = true;
		await tick();
		confirmButton?.focus();
	}

	async function change() {
		confirming = false;
		await tick();
		input?.focus();
	}

	function submit() {
		if (value != null) {
			App.getInstance().Socket.emit('SCHAETZUNG_ABGEBEN', value);
		}
	}
</script>

{#if confirming}
	<div class="flex flex-wrap items-center justify-center gap-3">
		<span class="text-xl">
			{value?.toLocaleString()}
			{einheit ?? ''} abgeben? Das lässt sich nicht mehr ändern.
		</span>
		<button
			bind:this={confirmButton}
			class="rounded-2xl bg-green-600 px-5 py-3 text-xl hover:bg-green-500"
			on:click={submit}
		>
			Ja, abgeben
		</button>
		<button class="rounded-2xl bg-zinc-600 px-5 py-3 text-xl hover:bg-zinc-500" on:click={change}>
			Ändern
		</button>
	</div>
{:else}
	<form
		class="flex flex-wrap items-center justify-center gap-3"
		on:submit|preventDefault={askToConfirm}
	>
		<label for="schaetzung" class="text-xl text-amber-300">Deine Schätzung</label>
		<input
			id="schaetzung"
			type="number"
			step="any"
			placeholder="Zahl eingeben"
			class="w-52 rounded-2xl border-2 border-amber-400 bg-zinc-800 px-4 py-2.5 text-right text-xl"
			bind:this={input}
			bind:value
		/>
		{#if einheit}
			<span class="text-lg text-zinc-300">{einheit}</span>
		{/if}
		<button
			class="rounded-2xl bg-green-600 px-5 py-3 text-xl hover:bg-green-500 disabled:bg-zinc-700 disabled:text-zinc-400"
			disabled={value == null}
		>
			Abgeben
		</button>
	</form>
{/if}
