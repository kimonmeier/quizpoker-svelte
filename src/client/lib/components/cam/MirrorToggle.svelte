<script lang="ts">
	import { cameraMirrored } from '@client/lib/stores/SettingStore';

	let className = '';
	/// Klassen für den Schalter
	export { className as class };

	const id = 'cameraMirrored';
</script>

<!-- Zwei Zellen für die Raster der Einstellungen: Beschriftung und Schalter -->
<label for={id}>
	Kamera spiegeln
	<span class="block text-xs text-zinc-400">für dich, die Mitspieler und die Zuschauer</span>
</label>
<input {id} type="checkbox" class="h-5 w-5 {className}" bind:checked={$cameraMirrored} />
