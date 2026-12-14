import { MemberStatus } from '@poker-lib/enums/MemberStatus.ts';
import StringHelper from '@poker-lib/utils/StringUtils.ts';
import { randomUUID } from 'node:crypto';
import type { Player } from '@server/entities/Player.ts';
import type { QuizPokerEventBus } from '@server/eventbus/Events.ts';
import type { HistoryManager } from './HistoryManager.ts';
import type { GameCode, PlayerId } from '@poker-lib/message/OpaqueTypes.ts';
import type { BasicManager } from './BasicManager.ts';
import type { AppServer, AppSocket } from './App.ts';
import { PUBLIC_ROOM_CODE } from './Konst.ts';

export default class PlayerManager implements BasicManager {
	private readonly historyManager: HistoryManager;
	private readonly eventBus: QuizPokerEventBus;
	private readonly server: AppServer;

	private players: Map<PlayerId, Player> = new Map();
	private rooms: Map<GameCode, PlayerId[]> = new Map();
	private chips: Map<string, number> = new Map();
	/// Socket-ID des Gamemasters pro Raum. Die Socket-ID bleibt bei einem kurzen
	/// Verbindungsabbruch (connectionStateRecovery) erhalten, die Spieler-UUID nicht.
	private gameMasters: Map<GameCode, string> = new Map();

	public constructor(
		historyManager: HistoryManager,
		eventBus: QuizPokerEventBus,
		server: AppServer
	) {
		this.historyManager = historyManager;
		this.eventBus = eventBus;
		this.server = server;

		this.eventBus.registerToEvent({
			event: 'NEXT-QUESTION',
			listener: (data) => {
				const roomCode = data.payload.Room;
				const foldedPlayers = this.getPlayersByRoom(roomCode);

				foldedPlayers.forEach((player) => {
					if (player.status == MemberStatus.PLEITE) {
						return;
					}

					const chips = this.getChips(player.playerId);
					if (chips == 0) {
						player.status = MemberStatus.PLEITE;
						this.server.in(player.playerId).socketsJoin(PUBLIC_ROOM_CODE);
					} else {
						this.server.in(player.playerId).socketsLeave(PUBLIC_ROOM_CODE);
						player.status = MemberStatus.ON;
					}

					this.players.set(player.playerId, player);

					this.historyManager.SendAndSaveToHistory(
						roomCode,
						'STATUS_CHANGED',
						player.playerId,
						player.status
					);
				});
			}
		});
	}

	public registerSocket(socket: AppSocket, uuid: PlayerId): void {
		socket
			.on('disconnect', () => this.disconnectPlayer(uuid))
			.on('PLAYER_CONNECTING', (name, room, callback) =>
				callback(this.connectPlayer(socket, uuid, room, name))
			)
			.on('PUBLIC_CONNECTING', (roomCode) => {
				this.rooms.set(roomCode, [...(this.rooms.get(roomCode) ?? []), uuid]);
				socket.join(roomCode);
				this.historyManager.PublishHistory(socket, roomCode);
			})
			.on('FOLD', () => this.fold(uuid))
			.on('UPDATE_PLAYER_CHIPS', (roomCode, playerId, chips) =>
				this.adjustChips(roomCode, playerId, chips)
			)
			.on('GAME_MASTER_CONNECTING', (twitchName, callback) => {
				const roomCode = StringHelper.generateRandomString(12) as GameCode;

				this.rooms.set(roomCode, [...(this.rooms.get(roomCode) ?? []), uuid]);

				// Zuerst beitreten, damit der Gamemaster seine eigene Stream-ID auch selbst bekommt
				socket.join(roomCode);
				socket.join('game-master-' + roomCode);
				this.gameMasters.set(roomCode, socket.id);

				this.historyManager.SendAndSaveToHistory(
					roomCode,
					'GAMEMASTER_LOGIN',
					this.createStreamId()
				);
				this.historyManager.SendAndSaveToHistory(roomCode, 'SET_STREAMER_NAME', twitchName);

				callback(uuid, roomCode);
			});
	}

	private connectPlayer(
		socket: AppSocket,
		playerId: PlayerId,
		roomCode: GameCode,
		name: string
	): PlayerId {
		const streamId = this.createStreamId();
		this.players.set(playerId, {
			playerId: playerId,
			name: name,
			streamId: streamId,
			roomCode: roomCode,
			status: MemberStatus.ON
		});

		socket.join(roomCode);
		socket.leave(PUBLIC_ROOM_CODE);

		this.rooms.set(roomCode, [...(this.rooms.get(roomCode) ?? []), playerId]);

		this.historyManager.PublishHistory(socket, roomCode);

		this.chips.set(playerId, 10_000);
		this.historyManager.SendAndSaveToHistory(roomCode, 'PLAYER_JOINED', playerId, name, streamId);

		console.log('Player connected', playerId, roomCode, name);
		console.log('Rooms:', socket.rooms);

		return playerId;
	}

	/// Zufällige VDO.Ninja Stream-ID. Wer die ID kennt, kann die Kamera ansehen,
	/// deshalb kryptografisch zufällig und nicht erratbar.
	private createStreamId(): string {
		return randomUUID().replaceAll('-', '');
	}

	private disconnectPlayer(playerId: PlayerId): void {
		let gameRoomCode: GameCode;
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

		this.players.delete(playerId);

		this.historyManager.SendAndSaveToHistory(gameRoomCode!, 'PLAYER_LEFT', playerId);
	}

	private fold(playerId: PlayerId): void {
		const player = this.getPlayerByUuid(playerId);
		player.status = MemberStatus.FOLDED;
		this.players.set(playerId, player);

		this.historyManager.SendAndSaveToHistory(
			player.roomCode,
			'STATUS_CHANGED',
			playerId,
			MemberStatus.FOLDED
		);
	}

	public isGameMaster(socketId: string, roomCode: GameCode): boolean {
		return this.gameMasters.has(roomCode) && this.gameMasters.get(roomCode) === socketId;
	}

	public getPlayerByUuid(uuid: PlayerId): Player {
		return this.players.get(uuid)!;
	}

	public getPlayers(): Player[] {
		return Array.from(this.players.values());
	}

	public getPlayersByRoom(roomCode: GameCode): Player[] {
		const playerIds = this.rooms.get(roomCode) ?? [];
		return playerIds.map((playerId) => this.players.get(playerId)!).filter((x) => x != null);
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

	public getRoomCodeByPlayerId(playerId: PlayerId): GameCode {
		for (const [roomCode, playerIds] of this.rooms.entries()) {
			if (playerIds.includes(playerId)) {
				return roomCode;
			}
		}
		console.error('Player not found in any room, room "NO_ROOM" returned');
		return 'NO_ROOM' as GameCode;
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
