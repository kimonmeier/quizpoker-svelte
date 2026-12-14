<script lang="ts">
	import GameMasterFragenTab from '@client/lib/components/gamemaster/GameMasterFragenTab.svelte';
	import GameMasterGameTab from '@client/lib/components/gamemaster/GameMasterGameTab.svelte';
	import GameMasterPlayerTab from '@client/lib/components/gamemaster/GameMasterPlayerTab.svelte';
	import Tabs from '@client/lib/components/tabs/Tabs.svelte';
	import type { TabInfo } from '@client/lib/components/tabs/Tabs.types';
	import { GameMasterTabPages } from '@client/lib/models/GameMasterTabs';
	import VodNinjaWrapper from '@client/lib/components/cam/VodNinjaWrapper.svelte';
	import { gameMasterStreamId } from '@client/lib/stores/CredentialStore';

	let tabs: TabInfo<GameMasterTabPages>[] = [
		{
			label: 'Spieler',
			value: GameMasterTabPages.Player,
			component: GameMasterPlayerTab
		},
		{
			label: 'Fragen',
			value: GameMasterTabPages.Fragen,
			component: GameMasterFragenTab
		},
		{
			label: 'Spiel',
			value: GameMasterTabPages.Game,
			component: GameMasterGameTab
		}
	];
</script>

<div class="flex flex-row items-center gap-3 p-2">
	<div class="w-64">
		<VodNinjaWrapper streamId={$gameMasterStreamId} publish />
	</div>
	<span class="text-sm text-gray-400">Deine Kamera</span>
</div>
<Tabs items={tabs} activeTabValue={GameMasterTabPages.Player}></Tabs>
