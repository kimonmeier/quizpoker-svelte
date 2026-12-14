<script lang="ts">
	import {
		bigBlindAmount,
		bigBlindPlayer,
		currentGameMasterFrage,
		gameMasterFrage
	} from '@client/lib/stores/GameMasterStore';
	import DataTable from '../datatable/DataTable.svelte';
	import { ConfigType, type DataTableConfig } from '../datatable/DataTable.types';
	import type { Frage } from '@client/lib/models/Frage';
	import { App } from '@client/lib/services/GameManager';
	import { gameCode } from '@client/lib/stores/GameStore';
	import { NumberUtils } from '@poker-lib/utils/NumberUtils';

	const config: DataTableConfig<Frage>[] = [
		{
			column: 'frage',
			type: ConfigType.Data,
			title: 'Frage'
		},
		{
			column: 'einheit',
			type: ConfigType.Data,
			title: 'Einheit',
			class: 'w-12'
		},
		{
			column: 'hinweis_1',
			type: ConfigType.Data,
			title: 'Hinweis 1'
		},
		{
			column: 'hinweis_2',
			type: ConfigType.Data,
			title: 'Hinweis 2'
		},
		{
			column: 'answer',
			type: ConfigType.Data,
			title: 'Antwort'
		},
		{
			type: ConfigType.Button,
			onClick: (frage: Frage) => {
				if (!frage.answer) {
					throw new Error('Antwort fehlt');
				}

				if (!Number.isFinite(NumberUtils.parseAnswer(frage.answer))) {
					throw new Error('Antwort ist keine Zahl: ' + frage.answer);
				}

				if (!frage.hinweis_1) {
					throw new Error('Hinweis 1 fehlt');
				}

				if (!frage.hinweis_2) {
					throw new Error('Hinweis 1 fehlt');
				}

				if (!$bigBlindPlayer) {
					throw new Error('Kein BigBlindPlayer gesetzt');
				}

				console.log('Big Blind Player', $bigBlindPlayer);
				console.log('Big Blind Amount', $bigBlindAmount);

				$currentGameMasterFrage = frage;

				App.getInstance().Socket.emit(
					'PLAY_QUESTION',
					$gameCode!,
					$bigBlindPlayer.id,
					$bigBlindAmount,
					frage.frage,
					frage.hinweis_1,
					frage.hinweis_2,
					frage.answer,
					frage.einheit
				);
			},
			title: 'Auswahl',
			value: 'Spielen'
		}
	];
</script>

<div class="w-full flex flex-row">
	<div class="flex gap-5">
		<button
			class="bg-green-400 border-black rounded-3xl p-3"
			on:click={() => navigator.clipboard.writeText(JSON.stringify($gameMasterFrage))}
		>
			Exportieren
		</button>
		<button
			class="bg-blue-400 border-black rounded-3xl p-3"
			on:click={() =>
				navigator.clipboard.readText().then((json) => ($gameMasterFrage = JSON.parse(json)))}
		>
			Importieren
		</button>
	</div>
</div>

<DataTable bind:data={$gameMasterFrage} configs={config} />
