<script lang="ts">
	import Icon from '@iconify/svelte';
	import { onDestroy } from 'svelte';
	import { cameraLabel, cameraMirrored } from '@client/lib/stores/SettingStore';

	/// Auswahl der Kamera vor dem Login, mit Vorschau. Gespeichert wird der Name der Kamera:
	/// Die Geräte-ID gilt nur für diese Seite, VDO.Ninja findet die Kamera nur über den Namen.

	let cameras: MediaDeviceInfo[] = [];
	let stream: MediaStream | null = null;
	let video: HTMLVideoElement | undefined;
	let error: string | null = null;
	let isLoading = false;
	let isDestroyed = false;

	$: if (video) video.srcObject = stream;

	const ERRORS: Record<string, string> = {
		NotAllowedError: 'Der Browser hat den Zugriff auf die Kamera nicht erlaubt.',
		NotFoundError: 'Es wurde keine Kamera gefunden.',
		NotReadableError: 'Die Kamera wird gerade von einem anderen Programm verwendet.'
	};

	/// Namen gibt es erst, wenn der Zugriff erlaubt ist. Deshalb zuerst irgendeine Kamera öffnen
	/// und danach, falls nötig, zur gespeicherten wechseln.
	async function start() {
		await run(async () => {
			await open(true);
			await loadCameras();

			const saved = cameras.find((x) => x.label == $cameraLabel);
			const current = stream?.getVideoTracks()[0]?.label;
			if (saved && saved.label != current) {
				await open({ deviceId: { exact: saved.deviceId } });
			} else if (!saved) {
				$cameraLabel = current ?? '';
			}
		});
	}

	async function select(event: Event) {
		const deviceId = (event.currentTarget as HTMLSelectElement).value;
		const camera = cameras.find((x) => x.deviceId == deviceId);
		if (!camera) {
			return;
		}

		$cameraLabel = camera.label;
		await run(() => open({ deviceId: { exact: camera.deviceId } }));
	}

	async function run(action: () => Promise<void>) {
		isLoading = true;
		error = null;
		try {
			await action();
		} catch (e) {
			error =
				(e instanceof DOMException && ERRORS[e.name]) || 'Die Kamera konnte nicht geöffnet werden.';
		} finally {
			isLoading = false;
		}
	}

	async function open(constraints: true | MediaTrackConstraints) {
		// Ohne HTTPS gibt es mediaDevices nicht
		if (!navigator.mediaDevices) {
			throw new DOMException('Kein Zugriff auf Kameras', 'NotAllowedError');
		}

		stop();
		const opened = await navigator.mediaDevices.getUserMedia({ video: constraints });
		stream = opened;
		// Während der Browser noch nachfragt, kann der Login schon fertig sein
		if (isDestroyed) {
			stop();
		}
	}

	async function loadCameras() {
		const devices = await navigator.mediaDevices.enumerateDevices();
		cameras = devices.filter((x) => x.kind == 'videoinput' && x.label);
	}

	/// Gibt die Kamera wieder frei, damit VDO.Ninja sie im Spiel öffnen kann
	function stop() {
		stream?.getTracks().forEach((track) => track.stop());
		stream = null;
	}

	onDestroy(() => {
		isDestroyed = true;
		stop();
	});
</script>

<div class="flex flex-col gap-2 px-2 py-1">
	<span class="font-bold">Kamera:</span>

	{#if cameras.length > 0}
		<div class="aspect-video w-full overflow-hidden rounded bg-zinc-900">
			<video
				bind:this={video}
				autoplay
				playsinline
				muted
				class="h-full w-full object-contain {$cameraMirrored ? '-scale-x-100' : ''}"
			></video>
		</div>
		<select
			aria-label="Kamera"
			class="w-full rounded bg-gray-600 px-2 py-1.5"
			value={cameras.find((x) => x.label == $cameraLabel)?.deviceId}
			disabled={isLoading}
			on:change={select}
		>
			{#each cameras as camera (camera.deviceId)}
				<option value={camera.deviceId}>{camera.label}</option>
			{/each}
		</select>
	{:else}
		<button
			type="button"
			class="flex items-center justify-center gap-2 rounded bg-gray-600 p-2 hover:bg-gray-500 disabled:text-gray-400"
			disabled={isLoading}
			on:click={start}
		>
			<Icon icon="mdi:camera" class="shrink-0 text-xl" />
			<span class="truncate">
				{#if isLoading}
					Bitte im Browser erlauben …
				{:else}
					{$cameraLabel || 'Kamera auswählen'}
				{/if}
			</span>
		</button>
	{/if}

	{#if error}
		<p role="alert" class="text-sm text-red-300">{error}</p>
	{/if}
</div>
