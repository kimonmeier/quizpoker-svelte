import PlayerManager from './PlayerManager.ts';
import BetManager from './BetManager.ts';
import SchaetzungManager from './SchaetzungManager.ts';
import { ControlsManager } from './ControlsManager.ts';
import { RoundManager } from './RoundManager.ts';
import { BlindManager } from './BlindManager.ts';
import { HistoryManager } from './HistoryManager.ts';
import { PermissionGuard } from './PermissionGuard.ts';
import { EventBus } from '@server/eventbus/EventBus.ts';
import type { EventDeclaration, QuizPokerEventBus } from '@server/eventbus/Events.ts';
import type { AppServer, AppSocket } from './SocketTypes.ts';
import type { PlayerId } from '@poker-lib/message/OpaqueTypes.ts';
import { randomUUID } from 'node:crypto';

/// Baut alle Manager zusammen und leitet die Events der Clients an sie weiter.
/// Braucht ein Event mehrere Manager, steht ihre Reihenfolge hier explizit an einer Stelle,
/// statt sich aus der Reihenfolge der Registrierung zu ergeben.
export class GameServer {
	public readonly eventBus: QuizPokerEventBus = new EventBus<EventDeclaration>();
	public readonly historyManager: HistoryManager;
	public readonly playerManager: PlayerManager;
	public readonly betManager: BetManager;
	public readonly blindManager: BlindManager;
	public readonly controlsManager: ControlsManager;
	public readonly schaetzungManager: SchaetzungManager;
	public readonly roundManager: RoundManager;
	public readonly permissionGuard: PermissionGuard;

	public constructor(server: AppServer) {
		// Die Manager registrieren sich im Konstruktor auf dem Event-Bus. Ihre Listener laufen
		// in dieser Reihenfolge.
		this.historyManager = new HistoryManager(server);
		this.playerManager = new PlayerManager(this.historyManager, this.eventBus, server);
		this.betManager = new BetManager(this.historyManager, this.eventBus, this.playerManager);
		this.blindManager = new BlindManager(
			this.eventBus,
			this.playerManager,
			this.betManager,
			server
		);
		this.controlsManager = new ControlsManager(
			this.historyManager,
			this.eventBus,
			this.betManager,
			this.blindManager,
			this.playerManager
		);
		this.schaetzungManager = new SchaetzungManager(
			this.historyManager,
			this.eventBus,
			this.playerManager,
			server
		);
		this.roundManager = new RoundManager(this.historyManager, this.eventBus);
		this.permissionGuard = new PermissionGuard(
			this.playerManager,
			this.controlsManager,
			this.betManager
		);
	}

	public connect(socket: AppSocket, id: PlayerId = randomUUID() as PlayerId): PlayerId {
		socket.join(id);

		// Zuerst die Prüfung, damit abgelehnte Events keinen Manager erreichen
		this.permissionGuard.registerSocket(socket, id);

		const player = this.playerManager;
		const bet = this.betManager;
		const controls = this.controlsManager;
		const schaetzung = this.schaetzungManager;
		const round = this.roundManager;
		const roomOf = (playerId: PlayerId) => player.getRoomCodeByPlayerId(playerId);

		socket
			.on('disconnect', () => {
				if (!player.isInAnyRoom(id)) {
					return;
				}

				// Die Einsätze zuerst entfernen, solange der Raum des Spielers noch bekannt ist
				bet.clearBetFromPlayer(roomOf(id), id);
				player.disconnect(id);
			})

			// Anmelden
			.on('PLAYER_CONNECTING', (name, room, callback) =>
				callback(player.connectPlayer(socket, id, room, name))
			)
			.on('PUBLIC_CONNECTING', (room, callback) => {
				player.connectViewer(socket, id, room);
				callback(true);
			})
			.on('GAME_MASTER_CONNECTING', (twitchName, callback) =>
				callback(id, player.connectGameMaster(socket, id, twitchName))
			)

			// Aktionen der Spieler
			.on('SCHAETZUNG_ABGEBEN', (value) => schaetzung.schaetzungAbgeben(id, value))
			.on('CHECK', () => {
				bet.check(id);
				controls.moveControlsForward(roomOf(id));
			})
			.on('CALL', () => {
				bet.call(id);
				controls.moveControlsForward(roomOf(id));
			})
			.on('RAISE', (valueRaisedTo) => {
				bet.raise(id, valueRaisedTo);
				controls.raise(roomOf(id), id);
			})
			.on('FOLD', () => {
				bet.fold(id);
				player.fold(id);
				controls.fold(roomOf(id));
			})
			.on('REPORT_VISIBILITY_CHANGED', (visible) => player.reportVisibility(id, visible))

			// Aktionen des Gamemasters
			.on(
				'PLAY_QUESTION',
				(room, bigBlindPlayerId, bigBlindAmount, frage, hinweis1, hinweis2, antwort, einheit) => {
					schaetzung.setAnswer(room, antwort);
					// Setzt die Spieler für die neue Frage zurück, die Blinds brauchen den neuen Status
					round.playNewQuestion(room, { frage, hinweis1, hinweis2, antwort, einheit });
					this.blindManager.setBlinds(room, bigBlindPlayerId, bigBlindAmount);
				}
			)
			.on('CHANGE_PHASE', (room, phase) => {
				controls.changePhase(room, phase);
				round.changePhase(room, phase);
			})
			.on('CHANGE_AUTOMATIC_PHASE_CHANGING', (room, activated) =>
				round.setAutomaticPhaseChanging(room, activated)
			)
			.on('GIVE_PLAYER_CONTROLS', (room, playerId) =>
				controls.givePlayerControlsByGameMaster(room, playerId)
			)
			.on('UPDATE_PLAYER_CHIPS', (room, playerId, chips) =>
				player.adjustChips(room, playerId, chips)
			)
			.on('UPDATE_PLAYER_EINSATZ', (room, playerId, einsatz) => bet.setBet(room, playerId, einsatz))
			.on('DRAW_WINNER', (room) => schaetzung.findWinner(room))
			.on('GAME_MASTER_REVEAL_SCHAETZUNGEN_TO_CROWD', (room) => schaetzung.revealSchaetzungen(room))
			.on('GAME_MASTER_REVEAL_SCHAETZUNGEN_TO_PLAYERS', (room, playerId) =>
				schaetzung.revealSchaetzungenToPlayers(room, playerId)
			);

		return id;
	}
}
