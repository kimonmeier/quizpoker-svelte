<script lang="ts">
	import { App } from '@client/lib/services/GameManager';
	import { BetActions, betStateOf, clampRaise } from '@client/lib/services/BetActions';
	import Modal from '../modal/Modal.svelte';
	import { minimumBet } from '@client/lib/stores/PlayerStore';
	import { currentPlayerId } from '@client/lib/stores/CredentialStore';
	import GroupBox from '../groupBox/GroupBox.svelte';
	import { schaetzungAbgegeben } from '@client/lib/stores/SchaetzungenStore';
	import {
		backgroundMusicIntenseVolume,
		backgroundMusicVolume,
		soundEffectsVolume
	} from '@client/lib/stores/SoundStore';
	import { videoActivated } from '@client/lib/stores/SettingStore';
	import { MINIMUM_RAISE_STEP } from '@poker-lib/GameConstants';

	export let showModal: boolean;

	/// Führt eine Setz-Aktion aus und schliesst danach das Modal
	function act(action: () => void) {
		action();
		showModal = false;
	}

	function submitSchaetzung(): void {
		if ($schaetzungAbgegeben) {
			return;
		}

		if (
			!confirm(
				'Sicher, dass du deine Schätzung abgeben möchtest? Dieser Schritt kann nicht rückgängig gemacht werden'
			)
		) {
			return;
		}

		App.getInstance().Socket.emit('SCHAETZUNG_ABGEBEN', schaetzung);

		$schaetzungAbgegeben = true;
	}

	let raiseTo = $minimumBet;
	let schaetzung = 0;

	/// Steigt der Mindest-Raise, wird der eingestellte Betrag mit angehoben
	function raiseToAtLeast(minimum: number) {
		if (raiseTo < minimum) {
			raiseTo = minimum;
		}
	}

	$: raiseToAtLeast($minimumBet);
	$: state = betStateOf($currentPlayerId);
	$: currentChips = $state.chips;
</script>

<Modal bind:showModal>
	<GroupBox title="Schätzung">
		<input type="number" class="bg-zinc-700 rounded-3xl text-right" bind:value={schaetzung} />
		<button
			disabled={$schaetzungAbgegeben}
			class="bg-green-400 disabled:bg-gray-700 rounded-3xl"
			on:click={submitSchaetzung}>Schätzung abgeben</button
		>
	</GroupBox>
	<GroupBox title="Einstellungen">
		<div class="flex flex-col w-full gap-5">
			<div class="flex flex-row">
				<div>Video-Hintergrund aktivieren:</div>

				<input type="checkbox" bind:checked={$videoActivated} />
			</div>
		</div>
	</GroupBox>
	<GroupBox title="Chips">
		<div class="flex flex-col">
			<h2>Deine Chips: {currentChips?.chips ?? 0}</h2>
			<h2>Dein Einsatz: {currentChips?.bet ?? 0}</h2>
			<h3>Mindesteinsatz: {$minimumBet}</h3>
		</div>
		<div class="flex flex-row w-full gap-5">
			<button
				class="disabled:bg-gray-700 bg-yellow-400 rounded-2xl flex-grow p-2"
				disabled={!$state.canCheck}
				on:click={() => act(BetActions.check)}
			>
				Check
			</button>
			<button
				class="disabled:bg-gray-700 bg-green-400 rounded-2xl flex-grow"
				disabled={!$state.canCall}
				on:click={() => act(BetActions.call)}
			>
				Call
			</button>
			<button
				class="disabled:bg-gray-700 bg-blue-400 rounded-2xl flex-grow p-2"
				disabled={!$state.canRaise}
				on:click={() => act(() => BetActions.raise(raiseTo, currentChips?.chips ?? 0))}
			>
				Raise
			</button>
			<button
				class="disabled:bg-gray-700 bg-red-400 rounded-2xl flex-grow p-2"
				on:click={() => act(BetActions.fold)}
				disabled={!$state.hasControl}
			>
				Fold
			</button>
		</div>
		<div class="flex flex-row">
			<div>Neuer Einsatz:</div>
			<input
				type="range"
				bind:value={raiseTo}
				min={$minimumBet}
				max={currentChips?.chips ?? 0}
				step={MINIMUM_RAISE_STEP}
			/>
			<input
				type="number"
				class="font-bold bg-neutral-700 rounded-xl"
				bind:value={raiseTo}
				on:blur={() => (raiseTo = clampRaise(raiseTo, currentChips?.chips ?? 0))}
			/>
		</div>
	</GroupBox>
	<GroupBox title="Game Einstellungen">
		<div class="flex flex-col w-full gap-5">
			<div class="flex flex-row">
				<div>Lautstärke normale Musik:</div>

				<input type="range" bind:value={$backgroundMusicVolume} min={0} max={1} step="0.005" />
			</div>
			<div class="flex flex-row">
				<div>Lautstärke intensive Musik:</div>

				<input
					type="range"
					bind:value={$backgroundMusicIntenseVolume}
					min={0}
					max={1}
					step="0.005"
				/>
			</div>
			<div class="flex flex-row">
				<div>Lautstärke Soundeffekte:</div>

				<input type="range" bind:value={$soundEffectsVolume} min={0} max={1} step="0.005" />
			</div>
		</div>
	</GroupBox>
</Modal>
