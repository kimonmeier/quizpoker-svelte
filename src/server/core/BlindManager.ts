import type PlayerManager from './PlayerManager.ts';
import type BetManager from './BetManager.ts';
import type { QuizPokerEventBus } from '@server/eventbus/Events.ts';
import type { GameCode, PlayerId } from '@poker-lib/message/OpaqueTypes.ts';

export class BlindManager {
	private readonly playerManager: PlayerManager;
	private readonly eventBus: QuizPokerEventBus;
	private readonly betManager: BetManager;

	public constructor(
		eventBus: QuizPokerEventBus,
		playerManager: PlayerManager,
		betManager: BetManager
	) {
		this.eventBus = eventBus;
		this.playerManager = playerManager;
		this.betManager = betManager;
	}

	public setBlinds(room: GameCode, bigBlindPlayerId: PlayerId, bigBlindAmount: number): void {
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
}
