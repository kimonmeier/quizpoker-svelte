<script lang="ts">
	import type { ToastModel } from '@client/lib/models/Toast';
	import { ToastType } from '@poker-lib/enums/ToastType';
	import { fly } from 'svelte/transition';

	export let toast: ToastModel;

	const STYLES: Record<ToastType, { title: string; background: string }> = {
		[ToastType.FOLD]: { title: 'Fold', background: 'bg-red-400' },
		[ToastType.CHECK]: { title: 'Check', background: 'bg-yellow-400' },
		[ToastType.RAISE]: { title: 'Raise', background: 'bg-purple-400' },
		[ToastType.CALL]: { title: 'Call', background: 'bg-green-400' }
	};

	$: style = STYLES[toast.type];
	$: chips = 'chips' in toast && toast.chips > 0 ? toast.chips : null;
</script>

<div class="absolute w-32 h-16 rounded-tl-2xl rounded-none overflow-hidden">
	<div
		in:fly={{ duration: 750, opacity: 0, x: 0, y: -100 }}
		out:fly={{ duration: 750, opacity: 0, x: 0, y: -100 }}
		class="{style.background} w-full h-full flex flex-col justify-center items-center rounded-br-3xl rounded-tl-2xl"
	>
		<div class="text-xl">{style.title}</div>
		{#if chips}
			<div class="text-lg">+{chips.toLocaleString()}</div>
		{/if}
	</div>
</div>
