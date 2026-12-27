<script lang="ts">
	import type { ToastModel } from '@client/lib/models/Toast';
	import { ToastType } from '@poker-lib/enums/ToastType';
	import { fly } from 'svelte/transition';

	export let toast: ToastModel;

	const STYLES: Record<ToastType, { title: string; background: string }> = {
		[ToastType.FOLD]: { title: 'Fold', background: 'bg-red-600' },
		[ToastType.CHECK]: { title: 'Check', background: 'bg-yellow-600' },
		[ToastType.RAISE]: { title: 'Raise', background: 'bg-purple-600' },
		[ToastType.CALL]: { title: 'Call', background: 'bg-green-600' }
	};

	$: style = STYLES[toast.type];
	$: chips = 'chips' in toast && toast.chips > 0 ? toast.chips : null;
</script>

<!-- Sitzt auf dem oberen Rand der Karte und verdeckt so weder Name noch Kamera -->
<div
	in:fly={{ duration: 400, y: 20 }}
	out:fly={{ duration: 400, y: -20 }}
	class="{style.background} absolute -top-7 right-3 z-10 whitespace-nowrap rounded-full px-3 py-0.5 text-base shadow-md shadow-black"
>
	{style.title}
	{#if chips}+{chips.toLocaleString()}{/if}
</div>
