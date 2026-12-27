<script lang="ts">
	import { MemberStatus } from '@poker-lib/enums/MemberStatus';
	import type { PlayerModel } from '@client/lib/models/Player';
	import { GameMasterActions } from '@client/lib/services/GameMasterActions';
	import { blinds, chipStore } from '@client/lib/stores/GameStore';
	import { playerWhichHasControl } from '@client/lib/stores/PlayerStore';
	import { schaetzungStore } from '@client/lib/stores/SchaetzungenStore';

	export let player: PlayerModel;

	const STATUS_LABELS: Partial<Record<MemberStatus, string>> = {
		[MemberStatus.FOLDED]: 'Fold',
		[MemberStatus.PLEITE]: 'Pleite'
	};

	$: hasControl = $playerWhichHasControl == player.id;
	$: entry = $chipStore.find((x) => x.playerId == player.id);
	$: chips = entry?.chips ?? 0;
	$: bet = entry?.bet ?? 0;
	$: schaetzung = $schaetzungStore.find((x) => x.playerId == player.id)?.schaetzung;
	$: tags = [
		$blinds?.dealerId == player.id && 'Dealer',
		$blinds?.smallBlindId == player.id && 'Small Blind',
		$blinds?.bigBlindId == player.id && 'Big Blind',
		STATUS_LABELS[player.playerStatus]
	].filter(Boolean);

	/// Schickt einen geänderten Betrag. Leere oder negative Eingaben werden zurückgesetzt.
	function change(event: Event, current: number, send: (value: number) => void) {
		const input = event.currentTarget as HTMLInputElement;
		const value = input.valueAsNumber;
		if (!Number.isFinite(value) || value < 0) {
			input.value = String(current);
			return;
		}
		send(value);
	}
</script>

<tr class="border-t border-zinc-700 [&>td]:px-2 [&>td]:py-2 {hasControl ? 'bg-amber-950' : ''}">
	<td class="max-w-52">
		<div class="flex items-center gap-2">
			<span
				class="h-3 w-3 shrink-0 rounded-full {player.isOnPage ? 'bg-green-500' : 'bg-red-500'}"
				title={player.isOnPage ? 'Ist auf der Spielseite' : 'Hat die Spielseite verlassen'}
			></span>
			<span class="truncate" title={player.name}>{player.name}</span>
		</div>
		<div class="text-xs text-zinc-400">
			{#if !player.isOnPage}<span class="text-red-400">nicht auf der Seite</span>{/if}
			{tags.join(' · ')}
		</div>
	</td>
	<td>
		<div class="flex items-center gap-2">
			<span class="tabular-nums">{schaetzung?.toLocaleString() ?? '–'}</span>
			{#if schaetzung != null}
				<button
					class="rounded-lg bg-zinc-700 px-2 py-1 text-xs hover:bg-zinc-600"
					title="Diese Schätzung allen Spielern zeigen"
					on:click={() => GameMasterActions.revealToPlayers(player.id)}
				>
					Aufdecken
				</button>
			{/if}
		</div>
	</td>
	<td>
		<input
			type="number"
			min="0"
			aria-label="Chips von {player.name}"
			class="w-24 rounded-lg border border-zinc-600 bg-zinc-800 px-2 py-1 text-right"
			value={chips}
			on:change={(e) => change(e, chips, (x) => GameMasterActions.setChips(player.id, x))}
		/>
	</td>
	<td>
		<input
			type="number"
			min="0"
			aria-label="Einsatz von {player.name}"
			class="w-24 rounded-lg border border-zinc-600 bg-zinc-800 px-2 py-1 text-right"
			value={bet}
			on:change={(e) => change(e, bet, (x) => GameMasterActions.setBet(player.id, x))}
		/>
	</td>
	<td>
		<button
			class="whitespace-nowrap rounded-lg px-3 py-1.5 text-sm {hasControl
				? 'bg-amber-600 hover:bg-amber-500'
				: 'bg-zinc-700 hover:bg-zinc-600'}"
			title={hasControl ? 'Zug wegnehmen' : 'Zug geben'}
			on:click={() => GameMasterActions.toggleControl(player.id)}
		>
			{hasControl ? 'Am Zug' : 'Zug geben'}
		</button>
	</td>
</tr>
