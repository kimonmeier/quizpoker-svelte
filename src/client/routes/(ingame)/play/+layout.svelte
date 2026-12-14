<script lang="ts">
	import { CheatingDetector } from '@client/lib/services/CheatingManager';
	import { onMount } from 'svelte';

	// Nur Spieler melden, ob sie auf der Seite sind, Zuschauer auf /public nicht
	const cheatingDetector = new CheatingDetector();

	// onMount läuft nur im Browser, beim Prerendern gibt es kein window
	onMount(() => {
		cheatingDetector.registerHandlers();
		return () => cheatingDetector.unregisterHandlers();
	});
</script>

<slot />
