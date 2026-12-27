import type PlayerManager from './PlayerManager.ts';
import type BetManager from './BetManager.ts';
import type { QuizPokerEventBus } from '@server/eventbus/Events.ts';
import type { GameCode, PlayerId } from '@poker-lib/message/OpaqueTypes.ts';
import type { HistoryManager } from './HistoryManager.ts';
import type { AppServer, AppSocket } from './SocketTypes.ts';
import { BLIND_INCREASE } from '@poker-lib/GameConstants.ts';

type Blinds = { bigBlindPlayerId: PlayerId; amount: number };

export class BlindManager {
	private readonly playerManager: PlayerManager;
	private readonly eventBus: QuizPokerEventBus;
	private readonly betManager: BetManager;
	private readonly historyManager: HistoryManager;
	private readonly server: AppServer;

	/// Die Blinds der aktuellen bzw. letzten Frage pro Raum
	private blinds: Map<GameCode, Blinds> = new Map();
	/// Vorschlag für die nächste Frage, solange sie noch nicht gespielt wurde
	private suggestions: Map<GameCode, { playerId: PlayerId | null; amount: number }> = new Map();

	public constructor(
		historyManager: HistoryManager,
		eventBus: QuizPokerEventBus,
		playerManager: PlayerManager,
		betManager: BetManager,
		server: AppServer
	) {
		this.historyManager = historyManager;
		this.eventBus = eventBus;
		this.playerManager = playerManager;
		this.betManager = betManager;
		this.server = server;

		// Läuft nach der Auszahlung im BetManager, die Chips sind also schon verteilt
		this.eventBus.on('PLAYER-WON-ROUND', ({ room }) => this.suggestNextBlinds(room));
	}

	public deleteRoom(room: GameCode): void {
		this.blinds.delete(room);
		this.suggestions.delete(room);
	}

	/// Der Big Blind der aktuellen Frage, 0 vor der ersten Frage
	public getBigBlind(room: GameCode): number {
		return this.blinds.get(room)?.amount ?? 0;
	}

	/// Der kleinste Big Blind, den die nächste Frage haben darf
	private getMinimumNextBigBlind(room: GameCode): number {
		const lastBlinds = this.blinds.get(room);
		return lastBlinds ? lastBlinds.amount + BLIND_INCREASE : 0;
	}

	public setBlinds(room: GameCode, bigBlindPlayerId: PlayerId, requestedAmount: number): void {
		const playingPlayers = this.playerManager.getPlayingPlayers(room);

		// Mit weniger als zwei Spielern gibt es keine Setzrunde
		if (playingPlayers.length < 2) {
			console.warn('Zu wenige Spieler für Blinds:', room);
			return;
		}

		let bigBlindPlayerIndex = playingPlayers.findIndex(
			(player) => player.playerId === bigBlindPlayerId
		);

		// Ist der gewählte Spieler pleite, übernimmt der erste Spieler, der noch mitspielt.
		// Sonst würde der Big Blind von einem Spieler ohne Chips gesetzt.
		if (bigBlindPlayerIndex < 0) {
			console.warn('Big Blind Spieler spielt nicht mit, nehme den ersten Spieler:', room);
			bigBlindPlayerIndex = 0;
			bigBlindPlayerId = playingPlayers[0].playerId;
		}

		const smallBlindPlayerIndex =
			(bigBlindPlayerIndex - 1 + playingPlayers.length) % playingPlayers.length;
		const smallBlindPlayer = playingPlayers[smallBlindPlayerIndex];

		// Die Blinds steigen mit jeder Frage. Der Gamemaster kann sie stärker erhöhen,
		// aber nicht senken.
		const bigBlindAmount = Math.max(requestedAmount, this.getMinimumNextBigBlind(room));
		this.blinds.set(room, { bigBlindPlayerId, amount: bigBlindAmount });
		this.suggestions.delete(room);

		// Der Dealer sitzt vor dem Small Blind. Zu zweit ist er wie beim Poker selbst der Small Blind.
		const dealer =
			playingPlayers.length == 2
				? smallBlindPlayer
				: playingPlayers[
						(smallBlindPlayerIndex - 1 + playingPlayers.length) % playingPlayers.length
					];
		this.historyManager.SendAndSaveToHistory(
			room,
			'BLINDS_SET',
			dealer.playerId,
			smallBlindPlayer.playerId,
			bigBlindPlayerId
		);

		this.betManager.addBet(room, {
			bet: bigBlindAmount / 2,
			player_id: smallBlindPlayer.playerId
		});

		this.betManager.addBet(room, {
			bet: bigBlindAmount,
			player_id: bigBlindPlayerId
		});

		this.eventBus.emit('BIG-BLIND-SET', { bigBlind: bigBlindPlayerId, room: room });
	}

	/// Schlägt dem Gamemaster die Blinds der nächsten Frage vor: der Big Blind wandert zum
	/// nächsten Spieler mit Chips und steigt um BLIND_INCREASE
	private suggestNextBlinds(room: GameCode): void {
		const lastBlinds = this.blinds.get(room);
		if (!lastBlinds) {
			return;
		}

		const seats = this.playerManager.getSeatOrder(room);
		const lastIndex = seats.findIndex((x) => x.playerId == lastBlinds.bigBlindPlayerId);

		let nextBigBlindPlayerId: PlayerId | null = null;
		for (let i = 1; i <= seats.length; i++) {
			const player = seats[(lastIndex + i) % seats.length];
			if (this.playerManager.getChips(player.playerId) > 0) {
				nextBigBlindPlayerId = player.playerId;
				break;
			}
		}

		const amount = this.getMinimumNextBigBlind(room);
		this.suggestions.set(room, { playerId: nextBigBlindPlayerId, amount });
		this.server.to('game-master-' + room).emit('NEXT_BLINDS', nextBigBlindPlayerId, amount);
	}

	/// Schickt den offenen Vorschlag noch einmal, z.B. wenn der Gamemaster neu geladen hat
	public sendSuggestion(socket: AppSocket, room: GameCode): void {
		const suggestion = this.suggestions.get(room);
		if (suggestion) {
			socket.emit('NEXT_BLINDS', suggestion.playerId, suggestion.amount);
		}
	}
}
