<script lang="ts">
	import { onDestroy } from 'svelte';
	import { BetActions, clampRaise, type BetState } from '@client/lib/services/BetActions';
	import { minimumBet } from '@client/lib/stores/PlayerStore';

	/// Zustand des Spielers am Zug
	export let state: BetState;

	/// So lange gilt der erste Druck auf F, bevor der zweite foldet
	const FOLD_CONFIRM_MS = 2_000;

	let raiseTo: number | null = $minimumBet;
	let raiseInput: HTMLInputElement | undefined;
	let hint = '';
	let foldArmed = false;
	let foldTimeout: ReturnType<typeof setTimeout> | undefined;

	$: chips = state.chips?.chips ?? 0;
	$: minimumRaise = Math.min($minimumBet, chips);

	/// Passt der Betrag nicht, wird er nur korrigiert. Gesetzt wird erst beim nächsten Klick,
	/// damit nie mehr Chips im Pot landen, als der Spieler eingegeben hat.
	function raise() {
		const allowed = clampRaise(raiseTo ?? 0, chips);
		if (allowed != raiseTo) {
			raiseTo = allowed;
			hint = `Auf ${allowed.toLocaleString()} angepasst, bitte noch einmal bestätigen`;
			return;
		}
		BetActions.raise(allowed);
	}

	function checkOrCall() {
		if (state.canCheck) {
			BetActions.check();
		} else {
			BetActions.call();
		}
	}

	function foldByKey() {
		if (foldArmed) {
			BetActions.fold();
			return;
		}
		foldArmed = true;
		foldTimeout = setTimeout(() => (foldArmed = false), FOLD_CONFIRM_MS);
	}

	function onKeydown(event: KeyboardEvent) {
		if (event.target === raiseInput && event.key == 'Escape') {
			raiseInput?.blur();
			return;
		}

		const isTyping =
			event.target instanceof HTMLElement && event.target.matches('input, select, textarea');
		const isInDialog = document.querySelector('dialog[open]') != null;
		if (isTyping || isInDialog || event.repeat || event.ctrlKey || event.altKey || event.metaKey) {
			return;
		}

		const actions: Record<string, () => void> = {
			c: checkOrCall,
			f: foldByKey,
			r: () => raiseInput?.select()
		};
		const action = actions[event.key.toLowerCase()];
		if (action) {
			// Sonst landet das R im Eingabefeld
			event.preventDefault();
			action();
		}
	}

	onDestroy(() => clearTimeout(foldTimeout));
</script>

<svelte:window on:keydown={onKeydown} />

<div class="flex flex-wrap items-center justify-center gap-3">
	<button
		class="rounded-2xl px-6 py-3 text-xl {state.canCheck
			? 'bg-yellow-600 hover:bg-yellow-500'
			: 'bg-green-600 hover:bg-green-500'}"
		on:click={checkOrCall}
	>
		{#if state.canCheck}
			Check
		{:else}
			{state.isCallAllIn ? 'All-in' : 'Call'}
			{state.callAmount.toLocaleString()}
		{/if}
		<kbd>C</kbd>
	</button>

	{#if state.canRaise}
		<form class="relative flex items-stretch" on:submit|preventDefault={raise}>
			<input
				type="number"
				step="any"
				aria-label="Neuer Einsatz"
				class="w-32 rounded-l-2xl border-2 border-r-0 border-blue-600 bg-zinc-800 px-3 text-right text-xl"
				bind:this={raiseInput}
				bind:value={raiseTo}
				on:input={() => (hint = '')}
			/>
			<button class="rounded-r-2xl bg-blue-600 px-5 py-3 text-xl hover:bg-blue-500">
				Raise <kbd>R</kbd>
			</button>
			<span
				class="absolute -bottom-5 left-0 whitespace-nowrap text-xs {hint
					? 'text-amber-300'
					: 'text-zinc-400'}"
			>
				{hint || `Einsatz erhöhen auf, mindestens ${minimumRaise.toLocaleString()}`}
			</span>
		</form>
	{/if}

	<button
		class="rounded-2xl bg-red-600 px-6 py-3 text-xl hover:bg-red-500"
		on:click={BetActions.fold}
	>
		{foldArmed ? 'Nochmal F zum Folden' : 'Fold'} <kbd>F</kbd>
	</button>
</div>

<style>
	kbd {
		display: none;
		margin-left: 0.4rem;
		border-radius: 0.3rem;
		background: rgb(0 0 0 / 30%);
		padding: 0.1rem 0.4rem;
		font-size: 0.75rem;
		font-family: inherit;
		vertical-align: middle;
	}

	/* Tastenkürzel nur mit einer Maus zeigen, auf Touchgeräten gibt es meist keine Tastatur */
	@media (hover: hover) {
		kbd {
			display: inline;
		}
	}
</style>
