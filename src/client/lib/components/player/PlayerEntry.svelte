<script lang="ts">
	import PlayerEntryField from './PlayerEntryField.svelte';
	import PlayerEntrySchaetzung from './PlayerEntrySchaetzung.svelte';
	import type { PlayerModel } from '@client/lib/models/Player';
	import { schaetzungStore } from '@client/lib/stores/SchaetzungenStore';
	import { chipStore } from '@client/lib/stores/GameStore';
	import { MemberStatus } from '@poker-lib/enums/MemberStatus';

	export let player: PlayerModel;

	$: entry = $chipStore.find((x) => x.playerId == player.id);
	$: chips = entry?.chips ?? 0;
	$: bet = entry?.bet ?? 0;
	$: isAllIn = chips > 0 && bet == chips;
	$: isPleite = player.playerStatus == MemberStatus.PLEITE || chips == 0;
	$: schaetzung = $schaetzungStore.find((x) => x.playerId == player.id);
</script>

<div class="flex h-[3.25rem] shrink-0 gap-1.5 rounded-b-lg bg-[#1e699c] p-1 [&>*]:flex-1">
	{#if isPleite}
		<PlayerEntryField label="Chips" class="bg-red-600">Pleite</PlayerEntryField>
	{:else}
		<PlayerEntryField label="Chips" class={isAllIn ? 'bg-yellow-600' : 'bg-gray-600'}>
			{isAllIn ? 'All-in' : (chips - bet).toLocaleString()}
		</PlayerEntryField>
		<PlayerEntrySchaetzung {schaetzung} />
		<PlayerEntryField
			label="Einsatz"
			class={player.playerStatus == MemberStatus.ON ? 'bg-pink-600' : 'bg-red-600'}
		>
			{player.playerStatus == MemberStatus.ON ? bet.toLocaleString() : 'Fold'}
		</PlayerEntryField>
	{/if}
</div>
