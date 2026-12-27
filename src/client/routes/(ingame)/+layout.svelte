<script lang="ts">
	import SettingsModal from '@client/lib/components/controls/SettingsModal.svelte';
	import ChipFlight from '@client/lib/components/games/ChipFlight.svelte';
	import GameBoard from '@client/lib/components/games/GameBoard.svelte';
	import PlayerCard from '@client/lib/components/player/PlayerCard.svelte';
	import { playerStore } from '@client/lib/stores/PlayerStore';
	import Icon from '@iconify/svelte';
	import BackgroundVideo from '@client/lib/assets/background.mp4';
	import { onMount } from 'svelte';
	import { videoActivated } from '@client/lib/stores/SettingStore';
	import { getBoardSeat, getSeats, TABLE_ROWS, type Seat } from '@client/lib/services/TableLayout';

	let settingsVisible = false;

	onMount(() => {
		// Ohne vorherige Benutzeraktion lehnt der Browser den Vollbildmodus ab
		document.documentElement.requestFullscreen().catch(() => {});
	});

	const gridArea = (seat: Seat) =>
		`grid-column: ${seat.column}; grid-row: ${seat.rowStart} / span ${seat.rowSpan}`;

	$: seats = getSeats($playerStore.length);
	$: boardSeat = getBoardSeat($playerStore.length);
</script>

{#if $videoActivated}
	<video
		class="absolute left-0 top-0 -z-50 h-full w-full object-cover blur-md"
		autoplay
		muted
		loop
		preload="none"
	>
		<source src={BackgroundVideo} type="video/mp4" />
	</video>
{/if}

<button
	class="absolute left-1 top-1 z-10 rounded-full bg-black/40 p-1.5 text-2xl text-white/60 hover:text-white"
	aria-label="Einstellungen"
	title="Einstellungen"
	on:click={() => (settingsVisible = true)}
>
	<Icon icon="mdi:cog" />
</button>
<SettingsModal bind:showModal={settingsVisible} />

<div class="flex h-screen w-full flex-col overflow-hidden">
	<div class="seats min-h-0 flex-1 p-2" style="--rows: {TABLE_ROWS}">
		<div class="min-h-0 p-2" style={gridArea(boardSeat)}>
			<div
				class="h-full w-full rounded-3xl border-[6px] border-indigo-600 bg-neutral-900 shadow-xl shadow-black"
			>
				<!-- Ohne Karte darüber ist das Spielfeld hoch genug für die grosse Kamera -->
				<GameBoard largeCam={boardSeat.rowStart == 1} />
			</div>
		</div>
		{#each $playerStore as player, i (player.id)}
			<div class="min-h-0 min-w-0" style={gridArea(seats[i])}>
				<PlayerCard {player} />
			</div>
		{/each}
	</div>

	<!-- Spieler haben hier ihre Leiste, Zuschauer nichts -->
	<slot />
</div>
<ChipFlight />

<style>
	.seats {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr) minmax(0, 1fr);
		grid-template-rows: repeat(var(--rows), minmax(0, 1fr));
	}
</style>
