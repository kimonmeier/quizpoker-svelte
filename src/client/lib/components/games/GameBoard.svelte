<script lang="ts">
	import { gameMasterStreamId } from '@client/lib/stores/CredentialStore';
	import VodNinjaWrapper from '../cam/VodNinjaWrapper.svelte';
	import { gamePot, gameStateStore } from '@client/lib/stores/GameStore';
	import Frage from './Frage.svelte';
	import { streamerName } from '@client/lib/stores/GameMasterStore';
</script>

<div class="w-full h-full grid grid-cols-3 grid-rows-5 gap-y-5 overflow-hidden py-5">
	<div class="flex w-full h-full justify-center items-center">
		<VodNinjaWrapper
			streamId={$gameMasterStreamId}
			class="w-[90%] shadow-lg shadow-black rounded-b-2xl"
		/>
	</div>
	<div
		class="rounded-3xl bg-zinc-800 flex col-span-2 text-lg justify-center items-center shadow-lg shadow-black"
	>
		Aktuell sind <span class="font-bold text-3xl mx-3">{$gamePot}</span> im Pot
	</div>

	{#if $gameStateStore.currentFrage != null}
		<Frage title="Frage">
			{$gameStateStore.currentFrage.frage}
			{#if $gameStateStore.currentFrage.einheit}
				<div class="text-sm text-gray-400 font-bold">
					Antwort in {$gameStateStore.currentFrage.einheit}
				</div>
			{/if}
		</Frage>
		{#if $gameStateStore.currentFrage.hinweis_1}
			<Frage title="Hinweis 1">
				{$gameStateStore.currentFrage.hinweis_1}
			</Frage>
		{/if}
		{#if $gameStateStore.currentFrage.hinweis_2}
			<Frage title="Hinweis 2">
				{$gameStateStore.currentFrage.hinweis_2}
			</Frage>
		{/if}
		{#if $gameStateStore.currentFrage.answer}
			<Frage title="Antwort">
				{$gameStateStore.currentFrage.answer}
			</Frage>
		{/if}
	{/if}

	<div class="col-span-3 row-span-4 mx-5" class:hidden={$gameStateStore.currentFrage}>
		{#if $streamerName}
			<iframe
				id="twitch-chat"
				src="https://chatis.is2511.com/v2/?channel={encodeURIComponent(
					$streamerName
				)}&animate=true&size=1&font=5&shadow=3"
				class="w-full h-full rounded-t-3xl"
				title="Chat"
			/>
		{/if}
	</div>
</div>

<style>
	.hidden {
		display: none;
		width: 0;
		height: 0;
		position: absolute;
	}
</style>
