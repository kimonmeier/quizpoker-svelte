<script lang="ts">
	let className = '';
	export { className as class };

	export let label: string;
</script>

<div
	class="flex min-w-0 flex-col items-center justify-center rounded-lg px-1 leading-tight shadow-md shadow-slate-700 {className}"
>
	<span class="text-[0.65rem] text-white/80">{label}</span>
	<span class="w-full truncate text-center text-base"><slot /></span>
</div>
