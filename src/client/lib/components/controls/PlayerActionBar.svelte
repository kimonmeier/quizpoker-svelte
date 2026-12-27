<script lang="ts">
	import { FragenPhase } from '@poker-lib/enums/FragenPhase';
	import { MemberStatus } from '@poker-lib/enums/MemberStatus';
	import { betStateOf } from '@client/lib/services/BetActions';
	import { currentPlayerId } from '@client/lib/stores/CredentialStore';
	import { gameStateStore, turnTimer } from '@client/lib/stores/GameStore';
	import { playerStore, playerWhichHasControl } from '@client/lib/stores/PlayerStore';
	import { ownSchaetzung } from '@client/lib/stores/SchaetzungenStore';
	import BetControls from './BetControls.svelte';
	import SchaetzungForm from './SchaetzungForm.svelte';
	import TurnCountdown from './TurnCountdown.svelte';

	$: state = betStateOf($currentPlayerId);
	$: chips = $state.chips?.chips ?? 0;
	$: bet = $state.chips?.bet ?? 0;
	$: status = $playerStore.find((x) => x.id == $currentPlayerId)?.playerStatus;
	$: playerInControl = $playerStore.find((x) => x.id == $playerWhichHasControl);
	$: frage = $gameStateStore.currentFrage;
	$: canEstimate =
		frage != null &&
		$gameStateStore.currentPhase == FragenPhase.FRAGE &&
		status == MemberStatus.ON &&
		$ownSchaetzung == null;
	$: waitingText = getWaitingText(
		status,
		frage != null,
		$gameStateStore.currentPhase,
		playerInControl?.name
	);

	function getWaitingText(
		status: MemberStatus | undefined,
		hasFrage: boolean,
		phase: FragenPhase,
		playerInControl: string | undefined
	): string {
		if (status == MemberStatus.PLEITE) {
			return 'Du hast keine Chips mehr';
		}
		if (!hasFrage) {
			return 'Gleich kommt die nächste Frage';
		}
		if (status == MemberStatus.FOLDED) {
			return 'Du hast gefoldet und wartest auf die nächste Frage';
		}
		if (playerInControl) {
			return `${playerInControl} ist am Zug`;
		}
		return phase == FragenPhase.FRAGE
			? 'Warte auf die anderen Schätzungen'
			: 'Gleich geht es weiter';
	}
</script>

<section
	aria-label="Deine Aktionen"
	class="grid min-h-28 shrink-0 grid-cols-[minmax(8rem,1fr)_auto_minmax(8rem,1fr)] items-center gap-4 border-t-4 px-5 pb-6 pt-3 {$state.hasControl
		? 'border-amber-400 bg-amber-950'
		: 'border-zinc-700 bg-zinc-900'}"
>
	<div class="leading-snug">
		<div class="text-lg">{(chips - bet).toLocaleString()} Chips</div>
		<div class="text-sm text-zinc-300">Einsatz {bet.toLocaleString()}</div>
	</div>

	<div aria-live="polite" class="flex flex-col items-center gap-2">
		{#if canEstimate}
			{#key frage?.id}
				<SchaetzungForm einheit={frage?.einheit} />
			{/key}
		{/if}
		{#if $state.hasControl}
			<BetControls state={$state} />
		{:else if !canEstimate}
			<div class="text-center text-xl text-zinc-300">{waitingText}</div>
		{/if}
	</div>

	<div class="text-right leading-snug">
		{#if $state.hasControl}
			<div class="text-xl text-amber-300">Du bist dran</div>
			{#if $turnTimer}
				<TurnCountdown timer={$turnTimer} />
			{/if}
		{/if}
		{#if $ownSchaetzung != null}
			<div class="text-sm text-zinc-300">
				Deine Schätzung: {$ownSchaetzung.toLocaleString()}
				{frage?.einheit ?? ''}
			</div>
		{:else if frage && !canEstimate && status == MemberStatus.ON}
			<div class="text-sm text-red-300">Keine Schätzung abgegeben</div>
		{/if}
	</div>
</section>
