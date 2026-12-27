<script lang="ts">
	let className = '';
	export { className as class };

	export let label: string;
</script>

<div
	class="field flex min-w-0 items-center justify-center rounded-lg px-1 leading-tight shadow-md shadow-slate-700 {className}"
>
	<span class="text-[0.65rem] text-white/80">{label}</span>
	<span class="value truncate text-base"><slot /></span>
</div>

<style>
	.field {
		flex-direction: column;
	}

	.value {
		max-width: 100%;
	}

	/* Auf der quer aufgebauten Karte steht der Wert neben der Beschriftung */
	@container slot (max-height: 12rem) {
		.field {
			flex-direction: row;
			gap: 0.35rem;
			padding-inline: 0.4rem;
		}

		.value {
			flex: 1;
			min-width: 0;
			text-align: right;
			font-size: 0.95rem;
			line-height: 1.1;
		}
	}
</style>
