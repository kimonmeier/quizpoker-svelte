<script lang="ts">
	import { MemberStatus } from '@poker-lib/enums/MemberStatus';
	import { FragenPhase } from '@poker-lib/enums/FragenPhase';
	import { getNextStep, PHASE_LABELS, type NextStep } from '@client/lib/services/GameFlow';
	import { GameMasterActions } from '@client/lib/services/GameMasterActions';
	import { gameMasterFragen } from '@client/lib/stores/GameMasterStore';
	import { chipStore, gamePot, gameStateStore, turnTimer } from '@client/lib/stores/GameStore';
	import { playerStore, playerWhichHasControl } from '@client/lib/stores/PlayerStore';
	import { schaetzungStore } from '@client/lib/stores/SchaetzungenStore';
	import TurnCountdown from '../controls/TurnCountdown.svelte';

	/// Während einer Setzrunde erst nach Rückfrage, weil sich eine Phase nicht zurücknehmen lässt
	function changePhase(phase: FragenPhase) {
		const isInterrupting = $playerWhichHasControl != null;
		if (!isInterrupting || confirm('Die Setzrunde läuft noch. Trotzdem weiter?')) {
			GameMasterActions.changePhase(phase);
		}
	}

	function run(step: NextStep) {
		switch (step.kind) {
			case 'question':
				return GameMasterActions.playQuestion(step.frage);
			case 'phase':
				return GameMasterActions.changePhase(step.phase);
			case 'winner':
				return GameMasterActions.drawWinner();
		}
	}

	function labelOf(step: NextStep): string {
		switch (step.kind) {
			case 'question':
				return 'Nächste Frage spielen';
			case 'phase':
				return `${PHASE_LABELS[step.phase]} zeigen`;
			case 'winner':
				return 'Gewinner ziehen';
			case 'wait':
				return step.reason;
		}
	}

	$: phase = $gameStateStore.currentPhase;
	$: frage = $gameStateStore.currentFrage;
	$: playing = $playerStore.filter((x) => x.playerStatus == MemberStatus.ON);
	$: step = getNextStep({
		phase,
		hasFrage: frage != null,
		pot: $gamePot,
		playerInControl: $playerStore.find((x) => x.id == $playerWhichHasControl)?.name ?? null,
		playingPlayers: playing.length,
		playersWithChips: $chipStore.filter((x) => (x.chips ?? 0) > 0).length,
		fragen: $gameMasterFragen
	});
	$: estimated = playing.filter(
		(player) => $schaetzungStore.find((x) => x.playerId == player.id)?.schaetzung != null
	).length;
</script>

<section class="rounded-2xl border-2 border-indigo-600 bg-zinc-900 p-4">
	<div class="flex flex-wrap items-start gap-x-8 gap-y-3">
		<div class="min-w-60 flex-1">
			<div class="text-sm text-indigo-300">
				{frage ? PHASE_LABELS[phase] : 'Keine laufende Frage'}
			</div>
			<div class="text-xl leading-snug">{frage?.frage ?? 'Bereit für die nächste Frage'}</div>
		</div>
		<div>
			<div class="text-sm text-zinc-400">Pot</div>
			<div class="text-2xl tabular-nums">{$gamePot.toLocaleString()}</div>
		</div>
		{#if frage}
			<div>
				<div class="text-sm text-zinc-400">Schätzungen</div>
				<div
					class="text-2xl tabular-nums {estimated == playing.length
						? 'text-green-400'
						: 'text-amber-300'}"
				>
					{estimated} von {playing.length}
				</div>
			</div>
		{/if}
	</div>

	<button
		class="mt-4 flex min-h-16 w-full flex-col items-center justify-center rounded-2xl bg-green-600 px-4 py-2 text-2xl hover:bg-green-500 disabled:bg-zinc-700 disabled:text-xl disabled:text-zinc-300"
		disabled={step.kind == 'wait'}
		on:click={() => run(step)}
	>
		{labelOf(step)}
		{#if step.kind == 'question'}
			<span class="text-sm font-normal text-green-100">{step.frage.frage}</span>
		{/if}
		{#if step.kind == 'wait' && $turnTimer}
			<TurnCountdown timer={$turnTimer} />
		{/if}
	</button>

	<div class="mt-3 flex flex-wrap items-center gap-2 text-sm">
		<span class="text-zinc-400">Von Hand zu:</span>
		{#each Object.values(FragenPhase) as target}
			<button
				class="rounded-lg px-3 py-1.5 {target == phase
					? 'bg-indigo-600'
					: 'bg-zinc-700 hover:bg-zinc-600 disabled:text-zinc-500 disabled:hover:bg-zinc-700'}"
				disabled={!frage || target == phase}
				on:click={() => changePhase(target)}
			>
				{PHASE_LABELS[target]}
			</button>
		{/each}
		<button
			class="ml-auto rounded-lg bg-zinc-700 px-3 py-1.5 hover:bg-zinc-600 disabled:text-zinc-500 disabled:hover:bg-zinc-700"
			disabled={estimated == 0}
			on:click={GameMasterActions.revealToCrowd}
		>
			Schätzungen den Zuschauern zeigen
		</button>
	</div>
</section>
