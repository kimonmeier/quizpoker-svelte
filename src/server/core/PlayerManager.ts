import { MemberStatus } from '@poker-lib/enums/MemberStatus.ts';
import StringHelper from '@poker-lib/utils/StringUtils.ts';
import { randomUUID } from 'node:crypto';
import type { Player } from '@server/entities/Player.ts';
import type { QuizPokerEventBus } from '@server/eventbus/Events.ts';
import type { HistoryManager } from './HistoryManager.ts';
import type { GameCode, PlayerId } from '@poker-lib/message/OpaqueTypes.ts';
import type { AppServer, AppSocket } from './SocketTypes.ts';
import { START_CHIPS } from '@poker-lib/GameConstants.ts';
import type { SessionRole } from '@poker-lib/message/ServerToClientEvents.ts';

export default class PlayerManager {
	private readonly historyManager: HistoryManager;
	private readonly eventBus: QuizPokerEventBus;
	private readonly server: AppServer;

	private players: Map<PlayerId, Player> = new Map();
	private rooms: Map<GameCode, PlayerId[]> = new Map();
	private chips: Map<string, number> = new Map();
	/// Spieler-ID des Gamemasters pro Raum. Die ID bleibt über die Session auch nach einem
	/// Neuladen erhalten.
	private gameMasters: Map<GameCode, PlayerId> = new Map();
	/// Spieler und Gamemaster, deren Kamera gespiegelt gezeigt wird
	private mirroredCameras: Set<PlayerId> = new Set();

	public constructor(
		historyManager: HistoryManager,
		eventBus: QuizPokerEventBus,
		server: AppServer
	) {
		this.historyManager = historyManager;
		this.eventBus = eventBus;
		this.server = server;

		this.eventBus.on('NEXT-QUESTION', ({ room }) => this.resetStatusForNextQuestion(room));
	}

	/// Pleite Spieler, denen der Gamemaster wieder Chips gegeben hat, spielen wieder mit
	private resetStatusForNextQuestion(roomCode: GameCode): void {
		this.getPlayersByRoom(roomCode).forEach((player) => {
			const chips = this.getChips(player.playerId);
			player.status = chips == 0 ? MemberStatus.PLEITE : MemberStatus.ON;

			this.historyManager.SendAndSaveToHistory(
				roomCode,
				'STATUS_CHANGED',
				player.playerId,
				player.status
			);
		});
	}

	public connectPlayer(
		socket: AppSocket,
		playerId: PlayerId,
		roomCode: GameCode,
		name: string
	): PlayerId {
		const streamId = this.createStreamId();
		this.players.set(playerId, {
			playerId: playerId,
			name: name.trim(),
			streamId: streamId,
			roomCode: roomCode,
			status: MemberStatus.ON
		});

		socket.join(roomCode);

		this.addToRoom(roomCode, playerId);

		this.historyManager.PublishHistory(socket, roomCode);

		this.chips.set(playerId, START_CHIPS);
		this.historyManager.SendAndSaveToHistory(
			roomCode,
			'PLAYER_JOINED',
			playerId,
			name.trim(),
			streamId
		);

		console.log('Player connected', playerId, roomCode, name);

		return playerId;
	}

	public connectViewer(socket: AppSocket, viewerId: PlayerId, roomCode: GameCode): void {
		this.addToRoom(roomCode, viewerId);
		socket.join(roomCode);
		this.historyManager.PublishHistory(socket, roomCode);
	}

	/// Eröffnet einen neuen Raum und gibt dessen Code zurück
	public connectGameMaster(
		socket: AppSocket,
		gameMasterId: PlayerId,
		twitchName: string
	): GameCode {
		const roomCode = StringHelper.generateRandomString(12) as GameCode;

		this.addToRoom(roomCode, gameMasterId);

		// Zuerst beitreten, damit der Gamemaster seine eigene Stream-ID auch selbst bekommt
		socket.join(roomCode);
		socket.join('game-master-' + roomCode);
		this.gameMasters.set(roomCode, gameMasterId);

		this.historyManager.SendAndSaveToHistory(roomCode, 'GAMEMASTER_LOGIN', this.createStreamId());
		this.historyManager.SendAndSaveToHistory(roomCode, 'SET_STREAMER_NAME', twitchName);

		return roomCode;
	}

	private addToRoom(roomCode: GameCode, id: PlayerId): void {
		this.rooms.set(roomCode, [...(this.rooms.get(roomCode) ?? []), id]);
	}

	/// Zufällige VDO.Ninja Stream-ID. Wer die ID kennt, kann die Kamera ansehen,
	/// deshalb kryptografisch zufällig und nicht erratbar.
	private createStreamId(): string {
		return randomUUID().replaceAll('-', '');
	}

	public disconnect(playerId: PlayerId): void {
		let gameRoomCode: GameCode | undefined;
		this.rooms.forEach((playerIds, roomCode) => {
			if (playerIds.includes(playerId)) {
				this.rooms.set(
					roomCode,
					playerIds.filter((id) => id !== playerId)
				);
				gameRoomCode = roomCode;
			}
		});

		this.chips.delete(playerId);
		this.mirroredCameras.delete(playerId);

		this.players.delete(playerId);

		// Verbindungen, die nie einem Raum beigetreten sind, haben niemanden zu benachrichtigen
		if (!gameRoomCode) {
			return;
		}

		if ((this.rooms.get(gameRoomCode) ?? []).length == 0) {
			this.closeRoom(gameRoomCode);
		} else {
			this.historyManager.SendAndSaveToHistory(gameRoomCode, 'PLAYER_LEFT', playerId);
		}
	}

	/// Ohne Teilnehmer wird der Raum nie mehr gebraucht. Vorher blieben die Daten jedes
	/// Raums bis zum Neustart des Servers im Speicher.
	private closeRoom(roomCode: GameCode): void {
		this.rooms.delete(roomCode);
		this.gameMasters.delete(roomCode);
		this.eventBus.emit('ROOM-CLOSED', { room: roomCode });
		console.log('Raum geschlossen:', roomCode);
	}

	public fold(playerId: PlayerId): void {
		const player = this.getPlayerByUuid(playerId);
		if (!player) {
			return;
		}

		player.status = MemberStatus.FOLDED;

		this.historyManager.SendAndSaveToHistory(
			player.roomCode,
			'STATUS_CHANGED',
			playerId,
			MemberStatus.FOLDED
		);
	}

	/// Meldet dem Gamemaster, ob ein Spieler gerade auf der Spielseite ist
	public reportVisibility(playerId: PlayerId, visible: boolean): void {
		const roomCode = this.getRoomCodeByPlayerId(playerId);
		if (!roomCode || !this.players.has(playerId)) {
			return;
		}

		this.server.to('game-master-' + roomCode).emit('REPORT_VISIBILITY_CHANGED', playerId, visible);
	}

	/// Verteilt, ob die Kamera eines Spielers oder des Gamemasters gespiegelt gezeigt wird.
	/// Zuschauer haben keine Kamera.
	public setCameraMirrored(id: PlayerId, mirrored: boolean): void {
		const roomCode = this.getRoomCodeByPlayerId(id);
		if (!roomCode || this.getRole(id, roomCode) == 'viewer') {
			return;
		}

		// Die Clients melden den Wert nach jedem Laden, er muss nur bei Änderungen verteilt werden
		if (this.mirroredCameras.has(id) == mirrored) {
			return;
		}

		if (mirrored) {
			this.mirroredCameras.add(id);
		} else {
			this.mirroredCameras.delete(id);
		}
		this.historyManager.SendAndSaveToHistory(
			roomCode,
			'CAMERA_MIRRORED',
			this.isGameMaster(id, roomCode) ? null : id,
			mirrored
		);
	}

	/// Ein Raum existiert, sobald ein Gamemaster ihn eröffnet hat
	public roomExists(roomCode: GameCode): boolean {
		return this.gameMasters.has(roomCode);
	}

	public isGameMaster(playerId: PlayerId, roomCode: GameCode): boolean {
		return this.gameMasters.has(roomCode) && this.gameMasters.get(roomCode) === playerId;
	}

	/// Verbindet eine fortgesetzte Session wieder mit ihrem Raum und schickt den aktuellen Stand
	public rejoin(socket: AppSocket, playerId: PlayerId): void {
		const roomCode = this.getRoomCodeByPlayerId(playerId);
		if (!roomCode) {
			socket.emit('SESSION', playerId, null, null);
			return;
		}

		const role = this.getRole(playerId, roomCode);
		socket.join(roomCode);
		if (role == 'gamemaster') {
			socket.join('game-master-' + roomCode);
		}

		socket.emit('SESSION', playerId, roomCode, role);
		this.historyManager.PublishHistory(socket, roomCode);
		this.reportVisibility(playerId, true);
	}

	private getRole(playerId: PlayerId, roomCode: GameCode): SessionRole {
		if (this.isGameMaster(playerId, roomCode)) {
			return 'gamemaster';
		}
		return this.players.has(playerId) ? 'player' : 'viewer';
	}

	public getPlayerByUuid(uuid: PlayerId): Player | undefined {
		return this.players.get(uuid);
	}

	public getPlayersByRoom(roomCode: GameCode): Player[] {
		return (this.rooms.get(roomCode) ?? []).flatMap((playerId) => {
			const player = this.players.get(playerId);
			return player ? [player] : [];
		});
	}

	/// Alle Spieler des Raums in Sitzordnung, auch gefoldete und pleite Spieler
	public getSeatOrder(roomCode: GameCode): Player[] {
		return this.getPlayersByRoom(roomCode).sort(this.comparePlayerFn);
	}

	public getPlayingPlayers(roomCode: GameCode): Player[] {
		return this.getSeatOrder(roomCode).filter((x) => x.status == MemberStatus.ON);
	}

	/// Ob die ID schon als Spieler, Gamemaster oder Zuschauer in einem Raum ist
	public isInAnyRoom(playerId: PlayerId): boolean {
		return Array.from(this.rooms.values()).some((playerIds) => playerIds.includes(playerId));
	}

	public getRoomCodeByPlayerId(playerId: PlayerId): GameCode | undefined {
		for (const [roomCode, playerIds] of this.rooms.entries()) {
			if (playerIds.includes(playerId)) {
				return roomCode;
			}
		}
		return undefined;
	}

	private comparePlayerFn(player1: Player, player2: Player): number {
		return StringHelper.hashCode(player1.playerId) - StringHelper.hashCode(player2.playerId);
	}

	public getChips(playerId: string): number {
		return this.chips.get(playerId) ?? 0;
	}

	public adjustChips(roomCode: GameCode, playerId: PlayerId, chipsAmount: number): void {
		this.chips.set(playerId, chipsAmount);

		this.historyManager.SendAndSaveToHistory(roomCode, 'CHIPS_CHANGED', playerId, chipsAmount);
	}
}
