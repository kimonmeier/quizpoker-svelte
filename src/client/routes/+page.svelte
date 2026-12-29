<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { App } from '$lib/services/GameManager';
	import {
		currentPlayerId,
		isGamemaster,
		isLoggedIn,
		rememberJoined,
		sessionEndReason
	} from '$lib/stores/CredentialStore';
	import CameraPicker from '$lib/components/cam/CameraPicker.svelte';
	import ErrorMessage from '$lib/components/alerts/ErrorMessage.svelte';
	import type { GameCode, PlayerId } from '@poker-lib/message/OpaqueTypes';
	import { gameCode } from '@client/lib/stores/GameStore';

	/// So lange wartet der Login auf die Antwort des Servers
	const LOGIN_TIMEOUT_MS = 5000;
	const CONNECT_TIMEOUT_MS = 5000;
	const CONNECTION_ERROR =
		'Beim Verbinden mit dem Server ist ein Fehler aufgetreten, bitte versuche es erneut!';

	let errors: string | undefined;
	let username = '';
	let roomCode = '';
	let isLoading = false;
	/// Der Zuschauer-Link tritt direkt bei und braucht keine Kamera
	let isViewer = false;

	async function login() {
		if (isLoading) {
			return;
		}

		if (!username.trim()) {
			errors = 'Bitte gib einen Namen ein.';
			return;
		}

		if (!$isGamemaster && !roomCode.trim()) {
			errors = 'Bitte gib den Room Code ein.';
			return;
		}

		isLoading = true;
		errors = undefined;

		try {
			if (!(await openConnection())) {
				errors = CONNECTION_ERROR;
				return;
			}

			const socket = App.getInstance().Socket.timeout(LOGIN_TIMEOUT_MS);

			if ($isGamemaster) {
				// emitWithAck liefert nur den ersten Wert der Antwort, hier kommen zwei
				const [playerId, newRoomCode] = await new Promise<[PlayerId | undefined, GameCode]>(
					(resolve, reject) =>
						socket.emit('GAME_MASTER_CONNECTING', username.trim(), (error, id, code) =>
							error ? reject(error) : resolve([id, code])
						)
				);
				if (!playerId) {
					errors = 'Der Raum konnte nicht eröffnet werden.';
					return;
				}

				currentPlayerId.set(playerId);
				gameCode.set(newRoomCode);
				isLoggedIn.set(true);
				rememberJoined(true);
				goto('gamemaster');
			} else {
				const playerId = await socket.emitWithAck(
					'PLAYER_CONNECTING',
					username.trim(),
					roomCode.trim() as GameCode
				);
				if (!playerId) {
					errors = 'Raum nicht gefunden. Bitte prüfe den Room Code.';
					return;
				}

				currentPlayerId.set(playerId);
				gameCode.set(roomCode.trim() as GameCode);
				isLoggedIn.set(true);
				rememberJoined(true);
				goto('play');
			}
		} catch {
			// Kein Callback innerhalb des Timeouts
			errors = CONNECTION_ERROR;
		} finally {
			isLoading = false;
		}
	}

	async function openConnection(): Promise<boolean> {
		App.getInstance().startApp();
		return App.getInstance().awaitConnection(CONNECT_TIMEOUT_MS);
	}

	async function joinAsViewer(room: GameCode) {
		if (!(await openConnection())) {
			errors = CONNECTION_ERROR;
			return;
		}

		try {
			const joined = await App.getInstance()
				.Socket.timeout(LOGIN_TIMEOUT_MS)
				.emitWithAck('PUBLIC_CONNECTING', room);

			if (!joined) {
				errors = 'Raum nicht gefunden.';
				return;
			}

			isLoggedIn.set(true);
			rememberJoined(true);
			goto('public');
		} catch {
			errors = CONNECTION_ERROR;
		}
	}

	// Kommt evtl. erst an, wenn die Login-Seite schon offen ist
	$: if ($sessionEndReason) {
		errors = $sessionEndReason;
		$sessionEndReason = null;
	}

	onMount(() => {
		if ($isLoggedIn) {
			goto($isGamemaster ? 'gamemaster' : 'play');
			return;
		}

		const linkedRoomCode = $page.url.searchParams.get('roomCode');
		if ($page.url.searchParams.has('public') && linkedRoomCode) {
			isViewer = true;
			joinAsViewer(linkedRoomCode as GameCode);
		} else if ($page.url.searchParams.has('gamemaster')) {
			$isGamemaster = true;
		} else if (linkedRoomCode) {
			// Über den Spieler-Link fehlt nur noch der Name
			roomCode = linkedRoomCode;
		}
	});
</script>

<div class="flex flex-col items-center justify-center m-auto h-full w-full">
	<div class="w-full max-w-lg rounded-xl border p-10">
		<h1>Gameshow Login!</h1>
		<form class="mt-5" on:submit|preventDefault={login}>
			<div class="flex flex-col px-2 py-1">
				<label class="font-bold mb-2" for="usernameInput"
					>{$isGamemaster ? 'Twitch-Name' : 'Name'}:</label
				>
				<input
					class="rounded bg-gray-600"
					id="usernameInput"
					disabled={isLoading}
					bind:value={username}
					type="text"
				/>
			</div>
			{#if !$isGamemaster}
				<div class="flex flex-col px-2 py-1">
					<label class="font-bold mb-2" for="roomCodeInput">Room Code:</label>
					<input
						class="rounded bg-gray-600"
						id="roomCodeInput"
						disabled={isLoading}
						bind:value={roomCode}
						type="text"
					/>
				</div>
			{/if}
			{#if !isViewer}
				<CameraPicker />
			{/if}
			<div class="flex flex-col px-2 py-1">
				<button
					class="rounded p-2 font-bold bg-blue-600 disabled:bg-gray-600"
					type="submit"
					disabled={isLoading || $isLoggedIn}
				>
					Login
				</button>
			</div>
		</form>
	</div>

	<ErrorMessage message={errors} />
</div>
