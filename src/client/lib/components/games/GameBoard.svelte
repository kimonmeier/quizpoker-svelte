<script lang="ts">
	import Icon from '@iconify/svelte';
	import { gameMasterMirrored, gameMasterStreamId } from '@client/lib/stores/CredentialStore';
	import VodNinjaWrapper from '../cam/VodNinjaWrapper.svelte';
	import { gamePot, gameStateStore, roundWinners } from '@client/lib/stores/GameStore';
	import { playerStore } from '@client/lib/stores/PlayerStore';
	import Frage from './Frage.svelte';
	import { streamerName } from '@client/lib/stores/GameMasterStore';

	/// Kamera des Gamemasters gross über dem Pot statt klein daneben. Braucht ein hohes Spielfeld.
	export let largeCam = false;

	$: frage = $gameStateStore.currentFrage;
	$: winnerNames = $roundWinners.map(
		(winner) => $playerStore.find((x) => x.id == winner.playerId)?.name ?? 'Spieler'
	);
</script>

<div class="board h-full w-full">
	<div class="flex h-full w-full flex-col gap-3 overflow-hidden p-3">
		<div class="header flex shrink-0 gap-3" class:largeCam>
			<div class="cam-box aspect-video shrink-0 overflow-hidden rounded-2xl shadow-lg shadow-black">
				<VodNinjaWrapper streamId={$gameMasterStreamId} mirrored={$gameMasterMirrored} />
			</div>
			<div
				id="pot"
				class="pot flex min-w-0 flex-1 items-center justify-center gap-2 rounded-2xl px-2 text-center shadow-lg shadow-black
				{winnerNames.length > 0 ? 'bg-yellow-500 text-black [text-shadow:none]' : 'bg-zinc-800'}"
			>
				{#if winnerNames.length > 0}
					<Icon icon="mdi:trophy" class="shrink-0 text-3xl" />
					<span class="min-w-0 text-xl leading-tight xl:text-2xl">
						{winnerNames.join(' und ')}
						{winnerNames.length > 1 ? 'teilen sich den Pot' : 'gewinnt'}
					</span>
				{:else}
					<Icon icon="mdi:poker-chip" class="shrink-0 text-3xl text-pink-400" />
					<span class="text-lg text-zinc-300">Pot</span>
					<span class="text-3xl tabular-nums xl:text-4xl">{$gamePot.toLocaleString()}</span>
				{/if}
			</div>
		</div>

		{#if frage}
			<div class="entries min-h-0 flex-1">
				<div class="flex h-full flex-col gap-3">
					<Frage title="Frage">
						{frage.frage}
						{#if frage.einheit}
							<div class="text-sm text-gray-400">Antwort in {frage.einheit}</div>
						{/if}
					</Frage>
					{#if frage.hinweis_1}
						<Frage title="Hinweis 1">{frage.hinweis_1}</Frage>
					{/if}
					{#if frage.hinweis_2}
						<Frage title="Hinweis 2">{frage.hinweis_2}</Frage>
					{/if}
					{#if frage.answer}
						<Frage title="Antwort" highlight>{frage.answer} {frage.einheit ?? ''}</Frage>
					{/if}
				</div>
			</div>
		{/if}

		<!-- Der Chat bleibt geladen und wird während einer Frage nur versteckt -->
		<div class="min-h-0 flex-1" class:hidden={frage}>
			{#if $streamerName}
				<iframe
					id="twitch-chat"
					src="https://chatis.is2511.com/v2/?channel={encodeURIComponent(
						$streamerName
					)}&animate=true&size=1&font=5&shadow=3"
					class="h-full w-full"
					title="Chat"
				/>
			{/if}
		</div>
	</div>
</div>

<style>
	/* Die Einträge richten sich nach der Grösse des Spielfelds, nicht des Fensters */
	.board {
		container: board / size;
	}

	.entries {
		container: entries / size;
	}

	.header {
		height: clamp(4rem, 20cqh, 10rem);
	}

	.cam-box {
		height: 100%;
	}

	.header.largeCam {
		height: auto;
		flex-direction: column;
		align-items: center;
	}

	/* So gross wie möglich, aber mit genug Platz für die Frage und drei weitere Einträge */
	.largeCam .cam-box {
		height: min(42cqh, (100cqw - 1.5rem) * 9 / 16);
	}

	.largeCam .pot {
		width: 100%;
		min-height: 3.25rem;
		flex: none;
	}
</style>
