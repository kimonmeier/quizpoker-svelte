<script lang="ts">
	import { BetActions, betStateOf, clampRaise } from '@client/lib/services/BetActions';
	import { minimumBet } from '@client/lib/stores/PlayerStore';
	import type { PlayerId } from '@poker-lib/message/OpaqueTypes';

	export let playerId: PlayerId;

	let raiseTo = $minimumBet;

	/// Steigt der Mindest-Raise, wird der eingegebene Betrag mit angehoben
	function raiseToAtLeast(minimum: number) {
		if (raiseTo < minimum) {
			raiseTo = minimum;
		}
	}

	$: raiseToAtLeast($minimumBet);
	$: state = betStateOf(playerId);
	$: currentChips = $state.chips;
</script>

<div class="absolute top-1 left-1">
	<div class="flex flex-col gap-2">
		<h2>Deine Chips: {currentChips?.chips ?? 0}</h2>
		<h2>Dein Einsatz: {currentChips?.bet ?? 0}</h2>
		<h3>Mindesteinsatz: {$minimumBet}</h3>
	</div>
</div>
<div class="flex flex-row w-full gap-5 col-span-3">
	<button
		class="disabled:bg-gray-700 bg-yellow-400 rounded-2xl flex-grow p-2"
		disabled={!$state.canCheck}
		on:click={BetActions.check}
	>
		Check
	</button>
	<button
		class="disabled:bg-gray-700 bg-green-400 rounded-2xl flex-grow p-2"
		disabled={!$state.canCall}
		on:click={BetActions.call}
	>
		Call
	</button>
	<input
		type="number"
		class="bg-neutral-700 rounded-2xl max-w-40 text-right p-2"
		bind:value={raiseTo}
		on:blur={() => (raiseTo = clampRaise(raiseTo, currentChips?.chips ?? 0))}
		disabled={!$state.canRaise}
	/>
	<button
		class="disabled:bg-gray-700 bg-blue-400 rounded-2xl flex-grow p-2"
		disabled={!$state.canRaise}
		on:click={() => BetActions.raise(raiseTo, currentChips?.chips ?? 0)}
	>
		Raise
	</button>
	<button
		class="disabled:bg-gray-700 bg-red-400 rounded-2xl flex-grow p-2"
		on:click={BetActions.fold}
		disabled={!$state.hasControl}
	>
		Fold
	</button>
</div>
