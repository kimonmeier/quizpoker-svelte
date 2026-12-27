<script lang="ts">
	export let title: string;
</script>

<section class="rounded-2xl border border-zinc-700 bg-zinc-900/80 p-4">
	<div class="mb-3 flex flex-wrap items-center gap-3">
		<h2 class="flex-1">{title}</h2>
		<slot name="actions" />
	</div>
	<slot />
</section>
