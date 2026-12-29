<script lang="ts">
	import { BLIND_INCREASE, MAX_TURN_SECONDS } from '@poker-lib/GameConstants';
	import { GameMasterActions } from '@client/lib/services/GameMasterActions';
	import {
		automaticPhaseChanging,
		nextBigBlindAmount,
		nextBigBlindPlayerId,
		turnSeconds
	} from '@client/lib/stores/GameMasterStore';
	import { playerStore } from '@client/lib/stores/PlayerStore';
	import MirrorToggle from '../cam/MirrorToggle.svelte';
	import Panel from './Panel.svelte';

	function changeTurnSeconds() {
		$turnSeconds = Math.min(MAX_TURN_SECONDS, Math.max(0, Math.round($turnSeconds || 0)));
		GameMasterActions.setTurnSeconds($turnSeconds);
	}
</script>

<Panel title="Einstellungen">
	<div class="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-3">
		<label for="bigBlindPlayer">Nächster Big Blind</label>
		<select
			id="bigBlindPlayer"
			class="max-w-44 rounded-lg border border-zinc-600 bg-zinc-800 px-2 py-1.5"
			bind:value={$nextBigBlindPlayerId}
		>
			<option value={null}>Automatisch</option>
			{#each $playerStore as player (player.id)}
				<option value={player.id}>{player.name}</option>
			{/each}
		</select>

		<label for="bigBlindAmount">
			Höhe des Big Blinds
			<span class="block text-xs text-zinc-400">
				steigt mit jeder Frage um mindestens {BLIND_INCREASE}
			</span>
		</label>
		<input
			id="bigBlindAmount"
			type="number"
			min="0"
			step="100"
			class="w-28 rounded-lg border border-zinc-600 bg-zinc-800 px-2 py-1.5 text-right"
			bind:value={$nextBigBlindAmount}
		/>

		<label for="turnSeconds">
			Sekunden pro Zug
			<span class="block text-xs text-zinc-400">
				0 = kein Limit. Danach wird gecheckt oder gefoldet.
			</span>
		</label>
		<input
			id="turnSeconds"
			type="number"
			min="0"
			max={MAX_TURN_SECONDS}
			step="5"
			class="w-28 rounded-lg border border-zinc-600 bg-zinc-800 px-2 py-1.5 text-right"
			bind:value={$turnSeconds}
			on:change={changeTurnSeconds}
		/>

		<label for="automaticPhase">
			Nach jeder Setzrunde automatisch weiter
			<span class="block text-xs text-zinc-400">zeigt den nächsten Hinweis oder die Antwort</span>
		</label>
		<input
			id="automaticPhase"
			type="checkbox"
			class="h-5 w-5 justify-self-end"
			bind:checked={$automaticPhaseChanging}
			on:change={() => GameMasterActions.setAutomaticPhaseChanging($automaticPhaseChanging)}
		/>

		<MirrorToggle class="justify-self-end" />
	</div>
</Panel>
