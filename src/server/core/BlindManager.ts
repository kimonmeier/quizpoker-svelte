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

		const bigBlindPlayerIndex = playingPlayers.findIndex(
			(player) => player.playerId === bigBlindPlayerId
		);

		let smallBlindPlayerIndex = bigBlindPlayerIndex - 1;
		if (smallBlindPlayerIndex < 0) {
			smallBlindPlayerIndex = playingPlayers.length - 1;
		}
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
