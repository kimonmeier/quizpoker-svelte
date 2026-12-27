<script lang="ts">
	import PlayerEntryField from './PlayerEntryField.svelte';
	import type { GameState } from '@client/lib/models/Poker';
	import type { Schaetzung } from '@client/lib/models/Schaetzung';
	import { gameStateStore } from '@client/lib/stores/GameStore';
	import { playerStore } from '@client/lib/stores/PlayerStore';
	import { schaetzungStore } from '@client/lib/stores/SchaetzungenStore';
	import { MemberStatus } from '@poker-lib/enums/MemberStatus';
	import { NumberUtils } from '@poker-lib/utils/NumberUtils';

	export let schaetzung: Schaetzung | undefined;

	function isClosestToAnswer(
		schaetzung: Schaetzung | undefined,
		gameStateStore: GameState,
		schaetzungen: Schaetzung[]
	): boolean {
		if (schaetzung?.schaetzung == null || !gameStateStore.currentFrage?.answer || !schaetzungen) {
			return false;
		}

		const correctAnswer = NumberUtils.parseAnswer(gameStateStore.currentFrage.answer);

		if (!Number.isFinite(correctAnswer)) {
			return false;
		}

		const allSchaetzungen = schaetzungen;

		if (allSchaetzungen.length === 0) {
			return false;
		}

		const myDifference = Math.abs(schaetzung.schaetzung - correctAnswer);

		const differences = allSchaetzungen
			.filter((x) => $playerStore.find((z) => z.id == x.playerId)?.playerStatus == MemberStatus.ON)
			.map((s) => Math.abs((s.schaetzung ?? -1000000) - correctAnswer));
		const minDifference = Math.min(...differences);

		return myDifference === minDifference || myDifference < minDifference;
	}
	$: isClosest = isClosestToAnswer(schaetzung, $gameStateStore, $schaetzungStore);
</script>

<div class="flex min-w-0 rounded-lg [&>*]:flex-1" class:closest={isClosest}>
	<PlayerEntryField label="Schätzung" class="bg-orange-600">
		{schaetzung?.schaetzung?.toLocaleString() ?? '–'}
	</PlayerEntryField>
</div>

<style>
	.closest {
		animation: pulse-animation 5s infinite linear;
	}

	@keyframes pulse-animation {
		0% {
			box-shadow: 0px 0px 30px 5px rgba(255, 255, 0, 0.6);
		}
		50% {
			box-shadow: 0px 0px 30px 7.5px rgba(255, 255, 0, 1);
		}
		100% {
			box-shadow: 0px 0px 30px 5px rgba(255, 255, 0, 0.6);
		}
	}
</style>
