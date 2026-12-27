<script lang="ts">
	import Icon from '@iconify/svelte';
	import { tick } from 'svelte';
	import { roundWinners } from '@client/lib/stores/GameStore';
	import type { RoundWinner } from '@poker-lib/message/ServerToClientEvents';

	/// Lässt die Chips aus dem Pot zu den Karten der Gewinner fliegen

	const CHIPS_PER_WINNER = 14;
	const DURATION_MS = 900;
	const DELAY_MS = 90;

	interface FlyingChip {
		id: string;
		x: number;
		y: number;
		dx: number;
		dy: number;
		delay: number;
	}

	let chips: FlyingChip[] = [];

	$: launch($roundWinners);

	async function launch(winners: RoundWinner[]) {
		chips = [];
		if (winners.length == 0 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
			return;
		}

		await tick();
		const pot = document.getElementById('pot')?.getBoundingClientRect();
		if (!pot) {
			return;
		}

		chips = winners.flatMap(({ playerId }) => {
			const card = document
				.querySelector(`[data-player-id="${CSS.escape(playerId)}"]`)
				?.getBoundingClientRect();
			if (!card) {
				return [];
			}

			return Array.from({ length: CHIPS_PER_WINNER }, (_, i) => {
				// Etwas Streuung, damit die Chips nicht auf einer Linie fliegen
				const x = pot.left + pot.width * (0.3 + Math.random() * 0.4);
				const y = pot.top + pot.height * (0.3 + Math.random() * 0.4);
				return {
					id: `${playerId}-${i}`,
					x,
					y,
					dx: card.left + card.width * (0.35 + Math.random() * 0.3) - x,
					dy: card.top + card.height * (0.4 + Math.random() * 0.2) - y,
					delay: i * DELAY_MS
				};
			});
		});
	}

	function fly(node: HTMLElement, chip: FlyingChip) {
		const { dx, dy, delay } = chip;
		const animation = node.animate(
			[
				{ transform: 'translate(-50%, -50%) scale(0.4)', opacity: 0 },
				{ transform: 'translate(-50%, -50%) scale(1.2)', opacity: 1, offset: 0.2 },
				{
					transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(1) rotate(360deg)`,
					opacity: 1,
					offset: 0.9
				},
				{
					transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.6) rotate(400deg)`,
					opacity: 0
				}
			],
			{ duration: DURATION_MS, delay, easing: 'ease-in-out', fill: 'both' }
		);
		return { destroy: () => animation.cancel() };
	}
</script>

<div aria-hidden="true" class="pointer-events-none fixed inset-0 z-20 overflow-hidden">
	{#each chips as chip (chip.id)}
		<div
			class="absolute text-4xl text-yellow-400"
			style="left: {chip.x}px; top: {chip.y}px"
			use:fly={chip}
		>
			<Icon icon="mdi:poker-chip" />
		</div>
	{/each}
</div>
