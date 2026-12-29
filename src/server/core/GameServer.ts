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
import type { GameCode, PlayerId } from '@poker-lib/message/OpaqueTypes.ts';
import { SessionManager } from './SessionManager.ts';

/// So lange bleibt ein Spieler nach einem Verbindungsabbruch im Spiel und kann zurückkehren
const RECONNECT_GRACE_PERIOD_MS = 60_000;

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
	private readonly sessions: SessionManager;
	/// Die aktuelle Verbindung jeder Session
	private readonly sockets: Map<PlayerId, AppSocket> = new Map();

	public constructor(server: AppServer, reconnectGracePeriodMs = RECONNECT_GRACE_PERIOD_MS) {
		this.sessions = new SessionManager(reconnectGracePeriodMs);

		// Die Manager registrieren sich im Konstruktor auf dem Event-Bus. Ihre Listener laufen
		// in dieser Reihenfolge.
		this.historyManager = new HistoryManager(server);
		this.playerManager = new PlayerManager(this.historyManager, this.eventBus, server);
		this.betManager = new BetManager(this.historyManager, this.eventBus, this.playerManager);
		this.blindManager = new BlindManager(
			this.historyManager,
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

		this.eventBus.on('TURN-EXPIRED', ({ room, playerId }) => this.turnExpired(room, playerId));

		this.eventBus.on('ROOM-CLOSED', ({ room }) => {
			this.historyManager.deleteRoom(room);
			this.betManager.deleteRoom(room);
			this.blindManager.deleteRoom(room);
			this.controlsManager.deleteRoom(room);
			this.schaetzungManager.deleteRoom(room);
			this.roundManager.deleteRoom(room);
		});
	}

	/// Ohne Zug innerhalb der Zeit checkt der Spieler, wenn das geht, sonst foldet er
	private turnExpired(room: GameCode, id: PlayerId): void {
		if (this.betManager.getBetValues(id) >= this.betManager.getHighestBet(room)) {
			this.check(room, id);
		} else {
			this.fold(room, id);
		}
	}

	private check(room: GameCode, id: PlayerId): void {
		this.betManager.check(id);
		this.controlsManager.moveControlsForward(room);
	}

	private fold(room: GameCode, id: PlayerId): void {
		this.betManager.fold(id);
		this.playerManager.fold(id);
		this.controlsManager.moveControlsForward(room);
	}

	/// Schickt einem Client den Stand, der nicht in der History des Raums steht
	private sendCurrentState(socket: AppSocket, id: PlayerId): void {
		const room = this.playerManager.getRoomCodeByPlayerId(id);
		if (!room) {
			return;
		}

		this.controlsManager.sendTurnTimer(socket, room);

		if (this.playerManager.isGameMaster(id, room)) {
			socket.emit(
				'GAME_SETTINGS',
				this.roundManager.isAutomaticPhaseChanging(room),
				this.controlsManager.getTurnSeconds(room)
			);
			this.schaetzungManager.sendAllSchaetzungen(socket, room);
			this.blindManager.sendSuggestion(socket, room);
		} else {
			this.schaetzungManager.sendOwnSchaetzung(socket, room, id);
		}
	}

	/// newId ist die ID für eine neue Session, sonst wird eine zufällige erzeugt
	public connect(socket: AppSocket, newId?: PlayerId): PlayerId {
		const { id, resumed } = this.sessions.open(socket.handshake?.auth?.token, newId);
		const replaced = this.sockets.get(id);
		this.sockets.set(id, socket);
		if (replaced) {
			replaced.emit('SESSION_REPLACED');
			replaced.disconnect(true);
		}
		socket.join(id);

		// Zuerst die Prüfung, damit abgelehnte Events keinen Manager erreichen
		this.permissionGuard.registerSocket(socket, id);

		const player = this.playerManager;
		const bet = this.betManager;
		const controls = this.controlsManager;
		const schaetzung = this.schaetzungManager;
		const round = this.roundManager;
		/// Führt die Aktion nur aus, wenn die Verbindung in einem Raum ist
		const inRoom = (action: (room: GameCode) => void) => {
			const room = player.getRoomCodeByPlayerId(id);
			if (room) {
				action(room);
			}
		};

		socket
			.on('disconnect', () => {
				// Eine neuere Verbindung hat die Session schon übernommen
				if (this.sockets.get(id) !== socket) {
					return;
				}
				this.sockets.delete(id);
				player.reportVisibility(id, false);

				// Der Spieler bleibt bis zum Ablauf der Wartezeit im Spiel und kann zurückkehren
				const remove = () => {
					// Zuerst die Setzrunde ohne ihn fortsetzen und die Einsätze entfernen, solange
					// der Raum und der Platz des Spielers noch bekannt sind
					inRoom((room) => {
						if (controls.getPlayerInControl(room) == id) {
							player.fold(id);
							controls.moveControlsForward(room);
						}
						controls.playerLeaves(room, id);
						bet.clearBetFromPlayer(room, id);
					});
					player.disconnect(id);
				};
				this.sessions.close(id, remove, !player.isInAnyRoom(id));
			})

			// Anmelden
			.on('PLAYER_CONNECTING', (name, room, callback) => {
				callback(player.connectPlayer(socket, id, room, name));
				this.sendCurrentState(socket, id);
			})
			.on('PUBLIC_CONNECTING', (room, callback) => {
				player.connectViewer(socket, id, room);
				callback(true);
				this.sendCurrentState(socket, id);
			})
			.on('GAME_MASTER_CONNECTING', (twitchName, callback) => {
				callback(id, player.connectGameMaster(socket, id, twitchName));
				this.sendCurrentState(socket, id);
			})

			// Aktionen der Spieler
			.on('SCHAETZUNG_ABGEBEN', (value) => schaetzung.schaetzungAbgeben(id, value))
			.on('CHECK', () => inRoom((room) => this.check(room, id)))
			.on('CALL', () =>
				inRoom((room) => {
					bet.call(id);
					controls.moveControlsForward(room);
				})
			)
			.on('RAISE', (valueRaisedTo) =>
				inRoom((room) => {
					bet.raise(id, valueRaisedTo);
					controls.raise(room, id);
				})
			)
			.on('FOLD', () => inRoom((room) => this.fold(room, id)))
			.on('REPORT_VISIBILITY_CHANGED', (visible) => player.reportVisibility(id, visible))
			.on('SET_CAMERA_MIRRORED', (mirrored) => player.setCameraMirrored(id, mirrored))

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
			.on('SET_TURN_SECONDS', (room, seconds) => controls.setTurnSeconds(room, seconds))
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

		if (resumed) {
			player.rejoin(socket, id);
			this.sendCurrentState(socket, id);
		} else {
			socket.emit('SESSION', id, null, null);
		}

		return id;
	}
}
