<script lang="ts">
	import { chipStore, gameCode, gamePot, gameStateStore } from '@client/lib/stores/GameStore';
	import GroupBox from '../groupBox/GroupBox.svelte';
	import { ArrayUtils } from '@poker-lib/utils/ArrayUtils';
	import Select from '../select/Select.svelte';
	import { App } from '@client/lib/services/GameManager';
	import {
		bigBlindAmount,
		bigBlindPlayer,
		gameMasterAutoChangePhase
	} from '@client/lib/stores/GameMasterStore';
	import { FragenPhase } from '@poker-lib/enums/FragenPhase';
	import { playerStore } from '@client/lib/stores/PlayerStore';
	import { BLIND_INCREASE } from '@poker-lib/GameConstants';

	function updatePhase() {
		App.getInstance().Socket.emit('CHANGE_PHASE', $gameCode!, $gameStateStore.currentPhase);
	}

	function announceWinner() {
		if ($gameStateStore.currentPhase != FragenPhase.ANTWORT) {
			alert('Nur während der Antwort kann ein Gewinner verkündet werden!');
			return;
		}

		// Die Blinds der nächsten Frage schlägt danach der Server mit NEXT_BLINDS vor
		App.getInstance().Socket.emit('DRAW_WINNER', $gameCode!);
	}

	function revealSchaetzungenToCrowd() {
		App.getInstance().Socket.emit('GAME_MASTER_REVEAL_SCHAETZUNGEN_TO_CROWD', $gameCode!);
	}

	function toggleAutomaticPhaseChanging() {
		App.getInstance().Socket.emit(
			'CHANGE_AUTOMATIC_PHASE_CHANGING',
			$gameCode!,
			$gameMasterAutoChangePhase
		);
	}
</script>

<div class="flex flex-col">
	<GroupBox title="Aktuelle Werte">
		<h2>Pot: {$gamePot.toLocaleString()}</h2>
		<h2>Alle Chips: {ArrayUtils.sumField($chipStore, 'chips').toLocaleString()}</h2>
		<h2>
			Differenz: {(
				ArrayUtils.sumField($chipStore, 'chips') - ArrayUtils.sumField($chipStore, 'bet')
			).toLocaleString()}
		</h2>
	</GroupBox>
	<GroupBox title="Phase">
		<Select
			class="bg-zinc-700 rounded-3xl p-2"
			bind:value={$gameStateStore.currentPhase}
			items={[
				FragenPhase.FRAGE,
				FragenPhase.RUNDE_1,
				FragenPhase.RUNDE_2,
				FragenPhase.ANTWORT,
				FragenPhase.PAUSE
			]}
			on:blur={updatePhase}
		></Select>
		<button
			class="rounded-full border border-black bg-green-400 disabled:bg-gray-700"
			disabled={$gameStateStore.currentPhase != FragenPhase.ANTWORT}
			on:click={announceWinner}
		>
			Gewinner ziehen!
		</button>
		<br />
		<label for="automaticPhaseChangeInput">Automatisches Wechseln der Phase</label>
		<input
			id="automaticPhaseChangeInput"
			type="checkbox"
			bind:checked={$gameMasterAutoChangePhase}
			on:change={toggleAutomaticPhaseChanging}
		/>
	</GroupBox>
	<GroupBox title="Big Blind">
		<label for="bigBlindPlayer">Big Blind</label>
		<Select
			id="bigBlindPlayer"
			class="bg-zinc-700 rounded-3xl p-2"
			bind:value={$bigBlindPlayer}
			allowEmpty={true}
			items={$playerStore}
			textColumn="name"
		/>
		<br />
		<label for="bigBlindAmount">Big Blind Betrag (steigt jede Frage um {BLIND_INCREASE})</label>
		<input
			id="bigBlindAmount"
			type="number"
			bind:value={$bigBlindAmount}
			class="bg-zinc-700 rounded-3xl p-2"
		/>
	</GroupBox>
	<GroupBox title="Generelle Aktionen">
		<button
			class="rounded-full border border-black bg-green-400"
			on:click={revealSchaetzungenToCrowd}
		>
			Schätzungen der Crowd zeigen
		</button>
		<br />
	</GroupBox>
</div>
