<script lang="ts">
	import Icon from '@iconify/svelte';
	import { gameMasterStreamId } from '@client/lib/stores/CredentialStore';
	import VodNinjaWrapper from '../cam/VodNinjaWrapper.svelte';
	import { gamePot, gameStateStore, roundWinners } from '@client/lib/stores/GameStore';
	import { playerStore } from '@client/lib/stores/PlayerStore';
	import Frage from './Frage.svelte';
	import { streamerName } from '@client/lib/stores/GameMasterStore';

	$: frage = $gameStateStore.currentFrage;
	$: winnerNames = $roundWinners.map(
		(winner) => $playerStore.find((x) => x.id == winner.playerId)?.name ?? 'Spieler'
	);
</script>

<div class="board h-full w-full">
	<div class="flex h-full w-full flex-col gap-3 overflow-hidden p-3">
		<div class="flex h-1/5 max-h-40 min-h-16 shrink-0 gap-3">
			<div class="aspect-video h-full shrink-0 overflow-hidden rounded-2xl shadow-lg shadow-black">
				<VodNinjaWrapper streamId={$gameMasterStreamId} />
			</div>
			<div
				id="pot"
				class="flex min-w-0 flex-1 items-center justify-center gap-2 rounded-2xl px-2 text-center shadow-lg shadow-black
				{winnerNames.length > 0 ? 'bg-yellow-500 text-black [text-shadow:none]' : 'bg-zinc-800'}"
			>
				{#if winnerNames.length > 0}
					<Icon icon="mdi:trophy" class="shrink-0 text-3xl" />
					<span class="min-w-0 text-xl leading-tight xl:text-3xl">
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
</style>
