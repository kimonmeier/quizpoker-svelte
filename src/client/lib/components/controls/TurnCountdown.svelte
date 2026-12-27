<script lang="ts">
	import { onMount } from 'svelte';
	import type { TurnTimer } from '@client/lib/stores/GameStore';

	export let timer: TurnTimer;

	/// Ab so vielen Sekunden wird die Zeit rot
	const URGENT_SECONDS = 10;

	let now = Date.now();
	$: seconds = Math.max(0, Math.ceil((timer.endsAt - now) / 1000));

	onMount(() => {
		const interval = setInterval(() => (now = Date.now()), 250);
		return () => clearInterval(interval);
	});
</script>

<div class="text-lg tabular-nums {seconds <= URGENT_SECONDS ? 'text-red-400' : ''}">
	noch {seconds} s
</div>
