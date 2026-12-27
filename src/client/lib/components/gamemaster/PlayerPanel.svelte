<script lang="ts">
	import { playerStore } from '@client/lib/stores/PlayerStore';
	import { chipStore } from '@client/lib/stores/GameStore';
	import { ArrayUtils } from '@poker-lib/utils/ArrayUtils';
	import Panel from './Panel.svelte';
	import PlayerRow from './PlayerRow.svelte';

	$: allChips = ArrayUtils.sumField($chipStore, 'chips');
</script>

<Panel title="Spieler">
	<span slot="actions" class="text-sm text-zinc-400">
		{allChips.toLocaleString()} Chips im Spiel
	</span>
	{#if $playerStore.length == 0}
		<p class="text-zinc-400">Noch niemand da. Schick den Spielern den Link oder den Code.</p>
	{:else}
		<div class="overflow-x-auto">
			<table class="w-full text-left">
				<thead class="text-sm text-zinc-400">
					<tr class="[&>th]:px-2 [&>th]:pb-2 [&>th]:font-normal">
						<th>Name</th>
						<th>Schätzung</th>
						<th>Chips</th>
						<th>Einsatz</th>
						<th>Zug</th>
					</tr>
				</thead>
				<tbody>
					{#each $playerStore as player (player.id)}
						<PlayerRow {player} />
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
</Panel>
