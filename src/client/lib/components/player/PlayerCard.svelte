<script lang="ts">
	import Icon from '@iconify/svelte';
	import { fade } from 'svelte/transition';
	import { MemberStatus } from '@poker-lib/enums/MemberStatus';
	import type { PlayerModel } from '@client/lib/models/Player';
	import VodNinjaWrapper from '../cam/VodNinjaWrapper.svelte';
	import PlayerEntry from './PlayerEntry.svelte';
	import { playerWhichHasControl } from '@client/lib/stores/PlayerStore';
	import { toastStore } from '@client/lib/stores/ToastStore';
	import PlayerToast from './PlayerToast.svelte';
	import TurnTimerBar from './TurnTimerBar.svelte';
	import { currentPlayerId } from '@client/lib/stores/CredentialStore';
	import { blinds, roundWinners, turnTimer } from '@client/lib/stores/GameStore';

	export let player: PlayerModel;
	$: hasControl = $playerWhichHasControl == player.id;
	// Die eigene Kamera wird direkt gesendet und lokal angezeigt, statt sie sich selbst
	// über eine zweite Verbindung zu schicken
	$: isOwn = $currentPlayerId == player.id;
	$: toast = $toastStore.find((x) => x.playerId == player.id);
	$: win = $roundWinners.find((x) => x.playerId == player.id);
	$: isOut = player.playerStatus != MemberStatus.ON;
	$: markers = [
		{ short: 'D', title: 'Dealer', id: $blinds?.dealerId, class: 'bg-white text-black' },
		{ short: 'SB', title: 'Small Blind', id: $blinds?.smallBlindId, class: 'bg-sky-600' },
		{ short: 'BB', title: 'Big Blind', id: $blinds?.bigBlindId, class: 'bg-rose-700' }
	].filter((x) => x.id == player.id);
</script>

<!-- Die Karte richtet sich nach dem Platz, den ihr das Spielfeld gibt -->
<div class="slot flex h-full w-full items-center justify-center px-3 pb-2 pt-7">
	<div
		data-player-id={player.id}
		class="card relative rounded-2xl border-[6px] shadow-lg shadow-black
			{win ? 'winner border-yellow-400' : hasControl ? 'turn border-amber-400' : 'border-[#1e699c]'}"
	>
		{#if toast}
			{#key toast.toastId}
				<PlayerToast {toast} />
			{/key}
		{/if}

		<div
			class="head relative flex h-9 shrink-0 items-center gap-1.5 rounded-t-lg bg-[#1e699c] px-2"
		>
			<span class="name min-w-0 flex-1 truncate" title={player.name}>
				{player.name}{isOwn ? ' (du)' : ''}
			</span>
			{#each markers as marker}
				<span
					title={marker.title}
					class="flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full px-1 text-xs [text-shadow:none] {marker.class}"
				>
					{marker.short}
				</span>
			{/each}
			<!-- Liegt über dem Kopf der Karte, damit sich die Grösse der Kamera nicht ändert -->
			{#if hasControl && $turnTimer}
				<div class="absolute inset-x-0 bottom-0">
					<TurnTimerBar timer={$turnTimer} />
				</div>
			{/if}
		</div>

		<div
			class="cam-slot relative min-h-0 overflow-hidden {isOut && !win
				? 'opacity-40 grayscale'
				: ''}"
		>
			<VodNinjaWrapper
				streamId={player.streamId}
				publish={isOwn}
				mirrored={player.cameraMirrored}
			/>
			{#if win}
				<div
					transition:fade
					class="absolute inset-x-0 bottom-0 flex items-center justify-center gap-2 bg-yellow-500 py-1 text-xl text-black [text-shadow:none]"
				>
					<Icon icon="mdi:trophy" /> +{win.chips.toLocaleString()}
				</div>
			{/if}
		</div>

		<PlayerEntry {player} />
	</div>
</div>

<style>
	.slot {
		container: slot / size;
	}

	/* Die Karte umschliesst die 16:9-Kamera genau. Nur bei wenig Höhe bleibt sie breiter, damit
	   Name und Chips Platz haben. Rand, Kopf und Fuss sind zusammen 6.25rem hoch, der Rand ist
	   links und rechts zusammen 0.75rem breit. */
	.card {
		display: flex;
		flex-direction: column;
		height: 100%;
		max-height: calc((100cqw - 0.75rem) * 9 / 16 + 6.25rem);
		width: clamp(min(14rem, 100cqw), calc((100cqh - 6.25rem) * 16 / 9 + 0.75rem), 100cqw);
	}

	.name {
		font-size: 1.25rem;
	}

	.cam-slot {
		flex: 1;
	}

	/* Bei wenig Höhe steht die Kamera links neben Name und Chips. Übereinander bliebe für sie
	   fast nichts übrig, z.B. mit 8 Spielern auf einem Laptop. */
	@container slot (max-height: 12rem) {
		.card {
			--info: 8.5rem;
			--cam-height: min(100cqh - 0.75rem, (100cqw - 0.75rem - var(--info)) * 9 / 16);
			--cam-width: calc(var(--cam-height) * 16 / 9);

			display: grid;
			grid-template-columns: var(--cam-width) minmax(0, 1fr);
			grid-template-rows: auto minmax(0, 1fr);
			width: min(100cqw, var(--cam-width) + 11.75rem);
			height: max(min(100cqh, 7.75rem), var(--cam-height) + 0.75rem);
			max-height: none;
		}

		.head {
			grid-column: 2;
			height: 1.9rem;
			border-top-left-radius: 0;
		}

		.name {
			font-size: 1.05rem;
		}

		.cam-slot {
			grid-column: 1;
			grid-row: 1 / span 2;
			border-radius: 0.5rem 0 0 0.5rem;
		}
	}

	.turn {
		animation: glow 1.6s infinite ease-in-out;
		--glow: 251 191 36;
	}

	.winner {
		animation: glow 0.8s infinite ease-in-out;
		--glow: 250 204 21;
	}

	@keyframes glow {
		0%,
		100% {
			box-shadow: 0 0 12px 4px rgb(var(--glow) / 40%);
		}
		50% {
			box-shadow: 0 0 28px 12px rgb(var(--glow) / 85%);
		}
	}
</style>
