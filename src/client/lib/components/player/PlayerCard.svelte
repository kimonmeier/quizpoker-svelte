<script lang="ts">
	import type { PlayerModel } from '@client/lib/models/Player';
	import VodNinjaWrapper from '../cam/VodNinjaWrapper.svelte';
	import PlayerEntry from './PlayerEntry.svelte';
	import { playerWhichHasControl } from '@client/lib/stores/PlayerStore';
	import { toastStore } from '@client/lib/stores/ToastStore';
	import PlayerToast from './PlayerToast.svelte';
	import PlayerName from './PlayerName.svelte';
	import { currentPlayerId } from '@client/lib/stores/CredentialStore';

	let className = '';

	export { className as class };

	export let player: PlayerModel;
	$: hasControl = $playerWhichHasControl == player.id;
	// Die eigene Kamera wird direkt gesendet und lokal angezeigt, statt sie sich selbst
	// über eine zweite Verbindung zu schicken
	$: isOwnCamera = $currentPlayerId == player.id;
	$: toast = $toastStore.find((x) => x.playerId == player.id);
</script>

<div
	class="{className} {hasControl
		? 'pulseCam'
		: ''} flex flex-col rounded-3xl rounded-b-2xl border-8 border-[#1e699c] m-24 my-auto shadow-lg shadow-black text-xl relative"
>
	<PlayerName name={player.name} />
	{#if toast}
		{#key toast.toastId}
			<PlayerToast {toast} />
		{/key}
	{/if}
	<VodNinjaWrapper streamId={player.streamId} publish={isOwnCamera} />
	<PlayerEntry class="thickBorder" {player} />
</div>

<style>
	@keyframes pulse-animation {
		0% {
			box-shadow: 0px 0px 30px 7.5px rgba(255, 0, 0, 0.4);
		}
		50% {
			box-shadow: 0px 0px 30px 15px rgba(255, 0, 0, 0.9);
		}
		100% {
			box-shadow: 0px 0px 30px 7.5px rgba(255, 0, 0, 0.4);
		}
	}

	.pulseCam {
		animation: pulse-animation 5s infinite linear;
	}
</style>
