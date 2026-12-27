<script lang="ts">
	import type { TurnTimer } from '@client/lib/stores/GameStore';

	export let timer: TurnTimer;

	$: remainingSeconds = Math.max(0, (timer.endsAt - Date.now()) / 1000);
</script>

{#key timer}
	<div class="h-1.5 w-full bg-black/40">
		<div
			class="bar h-full bg-amber-300"
			style="--start: {remainingSeconds /
				timer.totalSeconds}; animation-duration: {remainingSeconds}s"
		></div>
	</div>
{/key}

<style>
	.bar {
		transform-origin: left;
		animation: shrink linear forwards;
	}

	@keyframes shrink {
		from {
			transform: scaleX(var(--start));
		}
		to {
			transform: scaleX(0);
		}
	}
</style>
