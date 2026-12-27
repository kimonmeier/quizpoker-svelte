<script lang="ts">
	import Icon from '@iconify/svelte';
	import type { Frage } from '@client/lib/models/Frage';
	import { getNextFrage, parseFragen, validateFrage } from '@client/lib/services/GameFlow';
	import { gameMasterFragen } from '@client/lib/stores/GameMasterStore';
	import Panel from './Panel.svelte';
	import QuestionForm from './QuestionForm.svelte';

	const ICON_BUTTON =
		'rounded-lg p-1.5 text-lg text-zinc-300 hover:bg-zinc-700 hover:text-white disabled:text-zinc-600 disabled:hover:bg-transparent';

	let editingId: string | null = null;
	let message = '';

	$: nextId = getNextFrage($gameMasterFragen)?.id;
	$: hasPlayed = $gameMasterFragen.some((x) => x.played);

	const add = (frage: Frage) => ($gameMasterFragen = [...$gameMasterFragen, frage]);

	function save(frage: Frage) {
		$gameMasterFragen = $gameMasterFragen.map((x) => (x.id == frage.id ? frage : x));
		editingId = null;
	}

	function remove(frage: Frage) {
		if (confirm(`Frage löschen?\n\n${frage.frage}`)) {
			$gameMasterFragen = $gameMasterFragen.filter((x) => x.id != frage.id);
		}
	}

	function move(index: number, offset: number) {
		const fragen = [...$gameMasterFragen];
		[fragen[index], fragen[index + offset]] = [fragen[index + offset], fragen[index]];
		$gameMasterFragen = fragen;
	}

	const togglePlayed = (frage: Frage) =>
		($gameMasterFragen = $gameMasterFragen.map((x) =>
			x.id == frage.id ? { ...x, played: !x.played } : x
		));

	const resetPlayed = () =>
		($gameMasterFragen = $gameMasterFragen.map((x) => ({ ...x, played: false })));

	async function exportFragen() {
		try {
			// Die IDs und was schon gespielt wurde, gehören nicht zu den Fragen selbst
			const fragen = $gameMasterFragen.map((x) => ({ ...x, id: undefined, played: undefined }));
			await navigator.clipboard.writeText(JSON.stringify(fragen, null, '\t'));
			message = `${fragen.length} Fragen in die Zwischenablage kopiert`;
		} catch {
			message = 'Kein Zugriff auf die Zwischenablage';
		}
	}

	/// Hängt die Fragen an, damit ein Import nie bestehende Fragen löscht
	async function importFragen() {
		try {
			const fragen = parseFragen(await navigator.clipboard.readText());
			$gameMasterFragen = [...$gameMasterFragen, ...fragen];
			message = `${fragen.length} Fragen importiert`;
		} catch (error) {
			message =
				error instanceof SyntaxError
					? 'In der Zwischenablage sind keine exportierten Fragen'
					: `Import fehlgeschlagen: ${error instanceof Error ? error.message : error}`;
		}
	}
</script>

<Panel title="Fragen">
	<svelte:fragment slot="actions">
		{#if hasPlayed}
			<button
				class="rounded-lg bg-zinc-700 px-3 py-1.5 text-sm hover:bg-zinc-600"
				on:click={resetPlayed}
			>
				Alle wieder ungespielt
			</button>
		{/if}
		<button
			class="rounded-lg bg-zinc-700 px-3 py-1.5 text-sm hover:bg-zinc-600"
			title="Fragen aus der Zwischenablage anhängen"
			on:click={importFragen}
		>
			Importieren
		</button>
		<button
			class="rounded-lg bg-zinc-700 px-3 py-1.5 text-sm hover:bg-zinc-600 disabled:text-zinc-500"
			title="Alle Fragen in die Zwischenablage kopieren"
			disabled={$gameMasterFragen.length == 0}
			on:click={exportFragen}
		>
			Exportieren
		</button>
	</svelte:fragment>

	{#if message}
		<p role="status" class="mb-3 text-sm text-amber-300">{message}</p>
	{/if}

	<ol class="mb-3 flex flex-col gap-2">
		{#each $gameMasterFragen as frage, index (frage.id)}
			{@const error = validateFrage(frage)}
			<li>
				{#if editingId == frage.id}
					<QuestionForm
						{frage}
						on:save={(e) => save(e.detail)}
						on:cancel={() => (editingId = null)}
					/>
				{:else}
					<div
						class="flex items-center gap-2 rounded-xl border bg-zinc-800 px-3 py-2 {frage.id ==
						nextId
							? 'border-green-600'
							: 'border-transparent'}"
					>
						<div class="min-w-0 flex-1 {frage.played ? 'opacity-50' : ''}">
							<div class="truncate" title={frage.frage}>{frage.frage || '(ohne Text)'}</div>
							<div class="truncate text-xs text-zinc-400">
								{#if error}
									<span class="text-red-400">{error}</span>
								{:else}
									{frage.answer}
									{frage.einheit ?? ''}
									{#if frage.id == nextId}<span class="text-green-400"> · als Nächstes</span>{/if}
								{/if}
							</div>
						</div>
						<button
							class="whitespace-nowrap rounded-lg px-2 py-1 text-xs hover:bg-zinc-700 {frage.played
								? 'text-zinc-400'
								: 'text-zinc-300'}"
							title={frage.played ? 'Noch einmal spielen' : 'Überspringen'}
							on:click={() => togglePlayed(frage)}
						>
							{frage.played ? 'Gespielt' : 'Offen'}
						</button>
						<button
							class={ICON_BUTTON}
							aria-label="Nach oben"
							title="Nach oben"
							disabled={index == 0}
							on:click={() => move(index, -1)}
						>
							<Icon icon="mdi:arrow-up" />
						</button>
						<button
							class={ICON_BUTTON}
							aria-label="Nach unten"
							title="Nach unten"
							disabled={index == $gameMasterFragen.length - 1}
							on:click={() => move(index, 1)}
						>
							<Icon icon="mdi:arrow-down" />
						</button>
						<button
							class={ICON_BUTTON}
							aria-label="Bearbeiten"
							title="Bearbeiten"
							on:click={() => (editingId = frage.id)}
						>
							<Icon icon="mdi:pencil" />
						</button>
						<button
							class={ICON_BUTTON}
							aria-label="Löschen"
							title="Löschen"
							on:click={() => remove(frage)}
						>
							<Icon icon="mdi:delete" />
						</button>
					</div>
				{/if}
			</li>
		{/each}
	</ol>

	<QuestionForm on:save={(e) => add(e.detail)} />
</Panel>
