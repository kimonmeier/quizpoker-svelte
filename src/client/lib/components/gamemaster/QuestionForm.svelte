<script lang="ts">
	import { createEventDispatcher } from 'svelte';
	import type { Frage } from '@client/lib/models/Frage';
	import { validateFrage } from '@client/lib/services/GameFlow';

	/// Die Frage zum Bearbeiten, ohne wird eine neue angelegt
	export let frage: Frage | null = null;

	const dispatch = createEventDispatcher<{ save: Frage; cancel: void }>();
	const INPUT =
		'w-full rounded-lg border border-zinc-600 bg-zinc-800 px-3 py-2 placeholder:text-zinc-500';

	const empty = () => ({ frage: '', einheit: '', hinweis_1: '', hinweis_2: '', answer: '' });
	const prefix = frage?.id ?? 'neu';

	let values = { ...empty(), ...frage };
	let error: string | null = null;
	let firstInput: HTMLInputElement | undefined;

	function save() {
		error = validateFrage(values);
		if (error) {
			return;
		}

		dispatch('save', { ...values, id: frage?.id ?? crypto.randomUUID() });
		if (!frage) {
			values = empty();
			firstInput?.focus();
		}
	}
</script>

<form
	class="grid grid-cols-2 gap-3 rounded-xl bg-zinc-800/60 p-3"
	on:submit|preventDefault={save}
	on:input={() => (error = null)}
>
	<label class="col-span-2" for="{prefix}-frage">
		<span class="text-sm text-zinc-300">Frage</span>
		<input
			id="{prefix}-frage"
			class={INPUT}
			placeholder="Wie hoch ist der Mount Everest?"
			bind:this={firstInput}
			bind:value={values.frage}
		/>
	</label>
	<label for="{prefix}-hinweis1">
		<span class="text-sm text-zinc-300">Hinweis 1</span>
		<input id="{prefix}-hinweis1" class={INPUT} bind:value={values.hinweis_1} />
	</label>
	<label for="{prefix}-hinweis2">
		<span class="text-sm text-zinc-300">Hinweis 2</span>
		<input id="{prefix}-hinweis2" class={INPUT} bind:value={values.hinweis_2} />
	</label>
	<label for="{prefix}-antwort">
		<span class="text-sm text-zinc-300">Antwort (Zahl)</span>
		<input
			id="{prefix}-antwort"
			class={INPUT}
			inputmode="decimal"
			placeholder="8849"
			bind:value={values.answer}
		/>
	</label>
	<label for="{prefix}-einheit">
		<span class="text-sm text-zinc-300">Einheit (optional)</span>
		<input id="{prefix}-einheit" class={INPUT} placeholder="Meter" bind:value={values.einheit} />
	</label>
	<div class="col-span-2 flex items-center gap-3">
		<button class="rounded-lg bg-green-600 px-4 py-2 hover:bg-green-500">
			{frage ? 'Speichern' : 'Frage hinzufügen'}
		</button>
		{#if frage}
			<button
				type="button"
				class="rounded-lg bg-zinc-700 px-4 py-2 hover:bg-zinc-600"
				on:click={() => dispatch('cancel')}
			>
				Abbrechen
			</button>
		{/if}
		{#if error}
			<span role="alert" class="text-red-400">{error}</span>
		{/if}
	</div>
</form>
