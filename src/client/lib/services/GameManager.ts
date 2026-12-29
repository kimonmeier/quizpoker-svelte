import { goto } from '$app/navigation';
import { minimumBet, playerStore, playerWhichHasControl } from '../stores/PlayerStore';
import {
	currentPlayerId,
	gameMasterMirrored,
	gameMasterStreamId,
	forgetSessionToken,
	getSessionToken,
	hasJoined,
	isGamemaster,
	isLoggedIn,
	rememberJoined,
	sessionEndReason
} from '../stores/CredentialStore';
import { get } from 'svelte/store';
import {
	blinds,
	chipStore,
	gameCode,
	gamePot,
	gameStateStore,
	roundWinners,
	turnTimer
} from '../stores/GameStore';
import { ownSchaetzung, schaetzungStore } from '../stores/SchaetzungenStore';
import { MemberStatus } from '@poker-lib/enums/MemberStatus';
import { cameraMirrored } from '../stores/SettingStore';
import { toastStore } from '../stores/ToastStore';
import {
	backgroundMusicStore,
	backgroundMusicStoreIntense,
	soundEffectsStore
} from '../stores/SoundStore';
import { io, type Socket } from 'socket.io-client';
import type {
	RoundWinner,
	ServerToClientEvents,
	SessionRole
} from '@poker-lib/message/ServerToClientEvents';
import type { ClientToServerEvents } from '@poker-lib/message/ClientToServerEvents';
import type { GameCode, PlayerId } from '@poker-lib/message/OpaqueTypes';
import type { MemberAction } from '@poker-lib/enums/MemberAction';
import { FragenPhase } from '@poker-lib/enums/FragenPhase';
import {
	automaticPhaseChanging,
	nextBigBlindAmount,
	nextBigBlindPlayerId,
	streamerName,
	turnSeconds
} from '../stores/GameMasterStore';

/// So lange wird der Gewinner gefeiert
const WINNER_DURATION_MS = 9_000;

export type AppSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

/// Der Login, der zur aktuellen Seite gehört
export function getLoginPath(): string {
	return window.location.pathname.startsWith('/gamemaster') ? '/?gamemaster' : '/';
}

export class App {
	private static instance: App;

	public static getInstance(): App {
		if (App.instance == undefined) {
			new App();
		}

		return App.instance;
	}

	private client!: AppSocket;
	/// Während der Server die History nachspielt, keine Sounds abspielen
	private replayingHistory = false;
	private winnerTimeout: ReturnType<typeof setTimeout> | undefined;

	private constructor() {
		App.instance = this;
	}

	public startApp(): void {
		// Bei einem erneuten Login-Versuch die bestehende Verbindung wiederverwenden,
		// sonst entstünde pro Versuch eine weitere Verbindung mit eigenen Handlern
		if (this.client) {
			if (!this.client.connected) {
				this.client.connect();
			}
			return;
		}

		this.client = io({
			// Mit dem Token setzt der Server nach einem Abbruch oder Neuladen die Session fort
			auth: (callback) => callback({ token: getSessionToken() }),
			// Sofort ein WebSocket, ohne den Umweg über HTTP-Polling
			transports: ['websocket'],
			autoConnect: true,
			reconnection: true,
			reconnectionAttempts: 10000,
			// Nach einem Abbruch schnell wieder verbinden, höchstens 2 statt 5 Sekunden Pause
			reconnectionDelay: 500,
			reconnectionDelayMax: 2000
		});
		this.registerHandlers(this.client);
		this.shareCameraMirrored(this.client);

		this.client.connect();
	}

	public get IsConnected() {
		return this.client?.connected ?? false;
	}

	public get Socket() {
		return this.client;
	}

	/// Wartet höchstens timeoutMs auf die Verbindung und gibt zurück, ob sie steht
	public awaitConnection(timeoutMs: number): Promise<boolean> {
		if (this.client.connected) {
			return Promise.resolve(true);
		}

		return new Promise((resolve) => {
			const finish = () => {
				clearTimeout(timeout);
				this.client.off('connect', finish);
				resolve(this.client.connected);
			};
			const timeout = setTimeout(finish, timeoutMs);
			this.client.on('connect', finish);
		});
	}

	private registerHandlers(socket: AppSocket) {
		socket
			.on('PLAYER_JOINED', (id, name, streamId) => this.playerJoined(id, name, streamId))
			.on('PLAYER_LEFT', (id) => this.playerLeft(id))
			.on('GAMEMASTER_LOGIN', (streamId) => this.gameMasterLogin(streamId))
			.on('CHIPS_CHANGED', (id, chips) => this.changeChips(id, chips))
			.on('BET_CHANGED', (id, bet) => this.changeBet(id, bet))
			.on('STATUS_CHANGED', (id, status) => this.changePlayerStatus(id, status))
			.on('GIVE_PLAYER_CONTROLS', (id, minimumBet) => this.givePlayerControl(id, minimumBet))
			.on('TAKE_PLAYER_CONTROLS', () => this.takePlayerControl())
			.on('TURN_TIMER', (remaining, total) =>
				turnTimer.set(
					remaining == null ? null : { endsAt: Date.now() + remaining * 1000, totalSeconds: total }
				)
			)
			.on('BLINDS_SET', (dealerId, smallBlindId, bigBlindId) =>
				blinds.set({ dealerId, smallBlindId, bigBlindId })
			)
			.on('ROUND_WON', (winners) => this.roundWon(winners))
			.on('SCHAETZUNG_ACCEPTED', (schaetzung) => ownSchaetzung.set(schaetzung))
			.on('GAME_SETTINGS', (automatic, seconds) => {
				automaticPhaseChanging.set(automatic);
				turnSeconds.set(seconds);
			})
			.on('MEMBER_ISSUED_SCHAETZUNG', (id, schaetzung) =>
				this.memberIssuedSchaetzung(id, schaetzung)
			)
			.on('SHOW_TOAST', (playerId, action, value) => this.showToast(playerId, action, value))
			.on('CHANGE_POT', (pot) => gamePot.set(pot))
			.on('DISPLAY_NEXT_QUESTION', (frage, einheit) => this.displayNextQuestion(frage, einheit))
			.on('DISPLAY_NEXT_PHASE', (phase, value) => this.displayNextPhase(phase, value))
			.on('REPORT_VISIBILITY_CHANGED', (playerId, visible) =>
				playerStore.playerChangePage(playerId, visible)
			)
			.on('CAMERA_MIRRORED', (playerId, mirrored) => {
				if (playerId == null) {
					gameMasterMirrored.set(mirrored);
				} else {
					playerStore.setCameraMirrored(playerId, mirrored);
				}
			})
			.on('SET_STREAMER_NAME', (name) => {
				streamerName.set(name);
			})
			.on('NEXT_BLINDS', (playerId, amount) => this.nextBlinds(playerId, amount))
			.on('HISTORY_REPLAY', (replaying) => this.historyReplay(replaying))
			.on('SESSION_REPLACED', () => {
				forgetSessionToken();
				this.endSession('Das Spiel ist jetzt in einem anderen Tab offen.');
			})
			.on('SESSION', (playerId, roomCode, role) => this.session(playerId, roomCode, role));

		socket.io.on('reconnect', (attempt) =>
			console.log(`Attempt to reconnect for the ${attempt} time!`)
		);
		socket.io.on('error', (err) => console.log('Error occured', err));
	}

	/// Schickt die Einstellung nach dem Beitreten und bei jeder Änderung. Der Server verteilt
	/// sie an alle und ignoriert sie bei Zuschauern.
	private shareCameraMirrored(socket: AppSocket): void {
		const share = () => {
			if (get(isLoggedIn)) {
				socket.emit('SET_CAMERA_MIRRORED', get(cameraMirrored));
			}
		};
		isLoggedIn.subscribe(share);
		cameraMirrored.subscribe(share);
	}

	private playerJoined(playerId: PlayerId, name: string, streamId: string): void {
		playerStore.addPlayer({
			id: playerId,
			name: name,
			streamId: streamId,
			playerStatus: MemberStatus.ON,
			isOnPage: true,
			cameraMirrored: false
		});
	}

	private playerLeft(playerId: PlayerId): void {
		playerStore.removePlayer(playerId);
	}

	private gameMasterLogin(streamId: string): void {
		gameMasterStreamId.set(streamId);
	}

	private changeChips(playerId: PlayerId, chips: number): void {
		chipStore.setChips(playerId, chips);
	}

	private changeBet(playerId: PlayerId, bet: number): void {
		chipStore.setBet(playerId, bet);
	}

	private changePlayerStatus(playerId: PlayerId, status: MemberStatus): void {
		playerStore.updatePlayer(playerId, status);
	}

	private givePlayerControl(playerId: PlayerId, minimumBets: number): void {
		turnTimer.set(null);
		playerWhichHasControl.set(playerId);
		minimumBet.set(minimumBets);
	}

	private session(playerId: PlayerId, roomCode: GameCode | null, role: SessionRole | null): void {
		currentPlayerId.set(playerId);

		if (!roomCode || !role) {
			// Der Server kennt die Session nicht mehr, z.B. nach einem zu langen Abbruch oder einem
			// Neustart. hasJoined deckt den Fall ab, dass die Seite dazwischen neu geladen wurde.
			if (get(isLoggedIn) || hasJoined()) {
				this.endSession('Die Verbindung war zu lange unterbrochen, bitte melde dich neu an.');
			}
			return;
		}

		gameCode.set(roomCode);
		isGamemaster.set(role == 'gamemaster');
		isLoggedIn.set(true);

		const page = { gamemaster: '/gamemaster', player: '/play', viewer: '/public' }[role];
		if (window.location.pathname != page) {
			goto(page);
		}
	}

	private endSession(reason: string): void {
		this.resetGameState();
		isLoggedIn.set(false);
		rememberJoined(false);
		sessionEndReason.set(reason);
		goto(getLoginPath());
	}

	/// Leert alle Spiel-Stores, bevor der Server den Stand neu schickt
	private resetGameState(): void {
		playerStore.reset();
		chipStore.reset();
		schaetzungStore.reset();
		ownSchaetzung.set(null);
		blinds.set(null);
		gameMasterMirrored.set(false);
		turnTimer.set(null);
		this.showWinners([]);
		gamePot.set(0);
		gameStateStore.set({ currentPhase: FragenPhase.PAUSE, currentFrage: null });
		playerWhichHasControl.set(null);
		minimumBet.set(0);
	}

	private historyReplay(replaying: boolean): void {
		this.replayingHistory = replaying;

		// Bei einer fortgesetzten Session kennt der Client schon einen Stand. Ohne Zurücksetzen
		// wären danach z.B. alle Spieler doppelt da.
		if (replaying) {
			this.resetGameState();
		}

		// Nach dem Nachspielen die Musik passend zur aktuellen Phase starten
		if (!replaying) {
			const phase = get(gameStateStore).currentPhase;
			if (phase == FragenPhase.ANTWORT) {
				get(backgroundMusicStoreIntense).play();
			} else if (phase != FragenPhase.PAUSE) {
				get(backgroundMusicStore).play();
			}
		}
	}

	private nextBlinds(playerId: PlayerId | null, amount: number): void {
		nextBigBlindAmount.set(amount);
		nextBigBlindPlayerId.set(playerId);
	}

	private roundWon(winners: RoundWinner[]): void {
		this.showWinners(winners);
		if (winners.length > 0) {
			get(soundEffectsStore).play();
		}
	}

	private showWinners(winners: RoundWinner[]): void {
		clearTimeout(this.winnerTimeout);
		roundWinners.set(winners);
		if (winners.length > 0) {
			this.winnerTimeout = setTimeout(() => roundWinners.set([]), WINNER_DURATION_MS);
		}
	}

	private takePlayerControl(): void {
		turnTimer.set(null);
		playerWhichHasControl.set(null);
	}

	private memberIssuedSchaetzung(playerId: PlayerId, schaetzung: number): void {
		schaetzungStore.setSchaetzung(playerId, schaetzung);
	}

	private showToast(playerId: PlayerId, action: MemberAction, value?: number): void {
		toastStore.addToast(playerId, action, value);
	}

	private displayNextQuestion(frage: string, einheit?: string): void {
		schaetzungStore.clearSchaetzungen();
		this.showWinners([]);
		gameStateStore.update((gameState) => {
			gameState.currentPhase = FragenPhase.FRAGE;
			gameState.currentFrage = {
				id: crypto.randomUUID(),
				frage: frage,
				einheit: einheit
			};

			return gameState;
		});

		if (this.replayingHistory) {
			return;
		}

		get(backgroundMusicStore).stop();
		get(backgroundMusicStoreIntense).stop();
		get(backgroundMusicStore).play();
	}

	private displayNextPhase(phase: FragenPhase, value?: string): void {
		gameStateStore.update((gameState) => {
			gameState.currentPhase = phase;

			// Nach einer Pause gibt es keine Frage mehr, zu der ein Hinweis gehören könnte
			const frage = gameState.currentFrage;
			switch (phase) {
				case FragenPhase.PAUSE:
					gameState.currentFrage = null;
					break;
				case FragenPhase.RUNDE_1:
					if (frage) frage.hinweis_1 = value;
					break;
				case FragenPhase.RUNDE_2:
					if (frage) frage.hinweis_2 = value;
					break;
				case FragenPhase.ANTWORT:
					if (frage) frage.answer = value;
			}

			return gameState;
		});

		if (this.replayingHistory) {
			return;
		}

		get(soundEffectsStore).play();

		if (phase == FragenPhase.ANTWORT) {
			get(backgroundMusicStore).stop();
			get(backgroundMusicStoreIntense).play();
		}

		if (phase == FragenPhase.PAUSE) {
			get(backgroundMusicStore).stop();
			get(backgroundMusicStoreIntense).stop();
		}
	}
}
