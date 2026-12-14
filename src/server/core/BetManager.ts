import type { Bet, SidePot } from '../entities/Bet.ts';
import type PlayerManager from './PlayerManager.ts';
import type { QuizPokerEventBus } from '@server/eventbus/Events.ts';
import { SidePotHelper } from '@server/utils/SidePotHelper.ts';
import { MemberStatus } from '@poker-lib/enums/MemberStatus.ts';
import { ArrayUtils } from '@poker-lib/utils/ArrayUtils.ts';
import type { HistoryManager } from './HistoryManager.ts';
import type { BasicManager } from './BasicManager.ts';
import type { GameCode, PlayerId } from '@poker-lib/message/OpaqueTypes.ts';
import type { AppSocket } from './App.ts';
import { MemberAction } from '@poker-lib/enums/MemberAction.ts';

export default class BetManager implements BasicManager {
	private readonly playerManager: PlayerManager;
	private readonly eventBus: QuizPokerEventBus;
	private readonly historyManager: HistoryManager;

	private bets: Map<GameCode, Bet[]> = new Map();

	public constructor(
		historyManager: HistoryManager,
		eventBus: QuizPokerEventBus,
		playerManager: PlayerManager
	) {
		this.historyManager = historyManager;
		this.eventBus = eventBus;
		this.playerManager = playerManager;

		this.eventBus.registerToEvent({
			event: 'PLAYER-WON-ROUND',
			listener: (event) => this.announceWinner(event.payload.Room, ...event.payload.Players)
		});
	}

	public registerSocket(socket: AppSocket, uuid: PlayerId): void {
		socket
			.on('disconnect', () =>
				this.clearBetFromPlayer(this.playerManager.getRoomCodeByPlayerId(uuid), uuid)
			)
			.on('UPDATE_PLAYER_EINSATZ', (room, playerId, chips) =>
				this.addBet(room, { player_id: playerId, bet: chips - this.getBetValues(playerId) })
			)
			.on('FOLD', () => this.fold(uuid))
			.on('CHECK', () => this.check(uuid))
			.on('CALL', () => this.call(uuid))
			.on('RAISE', (valueRaisedTo) => this.raise(uuid, valueRaisedTo));
	}

	private fold(playerId: PlayerId): void {
		const roomCode = this.playerManager.getRoomCodeByPlayerId(playerId);

		this.historyManager.SendAndSaveToHistory(roomCode, 'SHOW_TOAST', playerId, MemberAction.FOLDED);
	}

	private check(playerId: PlayerId): void {
		const betValues = this.getBetValues(playerId);
		const roomCode = this.playerManager.getRoomCodeByPlayerId(playerId);

		if (betValues < this.getHighestBet(roomCode)) {
			this.call(playerId);
			return;
		}

		this.historyManager.SendAndSaveToHistory(roomCode, 'SHOW_TOAST', playerId, MemberAction.CHECK);
	}

	private call(playerId: PlayerId): void {
		const betValues = this.getBetValues(playerId);
		const roomCode = this.playerManager.getRoomCodeByPlayerId(playerId);

		// Gecallt wird immer auf den höchsten Einsatz im Raum, nicht auf den Einsatz des
		// letzten Spielers. Sonst callen alle nach einem kleineren All-in zu wenig.
		const bet: Bet = {
			player_id: playerId,
			bet: this.getHighestBet(roomCode) - betValues
		};
		this.addBet(roomCode, bet);

		// addBet kürzt den Einsatz bei zu wenig Chips (All-in), daher bet.bet anzeigen
		this.historyManager.SendAndSaveToHistory(
			roomCode,
			'SHOW_TOAST',
			playerId,
			MemberAction.CALL,
			bet.bet
		);
	}

	private raise(playerId: PlayerId, valueRaisedTo: number): void {
		const betValues = this.getBetValues(playerId);
		const valueRaised = valueRaisedTo - betValues;
		const roomCode = this.playerManager.getRoomCodeByPlayerId(playerId);

		this.addBet(roomCode, { player_id: playerId, bet: valueRaised });

		this.historyManager.SendAndSaveToHistory(
			roomCode,
			'SHOW_TOAST',
			playerId,
			MemberAction.RAISE,
			valueRaised
		);
	}

	public getHighestBet(roomCode: GameCode): number {
		const betsPerPlayer = new Map<PlayerId, number>();
		(this.bets.get(roomCode) ?? []).forEach((bet) => {
			betsPerPlayer.set(bet.player_id, (betsPerPlayer.get(bet.player_id) ?? 0) + bet.bet);
		});

		return Math.max(0, ...betsPerPlayer.values());
	}

	public getBetValues(userId: PlayerId): number {
		const roomCode = this.playerManager.getRoomCodeByPlayerId(userId);
		const bets = this.bets.get(roomCode);
		if (!bets) {
			return 0;
		}
		return ArrayUtils.sumField(
			bets.filter((x) => x.player_id == userId),
			'bet'
		);
	}

	public addBet(roomCode: GameCode, bet: Bet): void {
		const playerChips = this.playerManager.getChips(bet.player_id);
		if (playerChips <= bet.bet + this.getBetValues(bet.player_id)) {
			bet.bet = playerChips - this.getBetValues(bet.player_id);
		}

		if (!this.bets.get(roomCode)) {
			this.bets.set(roomCode, []);
		}

		this.bets.get(roomCode)!.push(bet);

		this.historyManager.SendAndSaveToHistory(
			roomCode,
			'BET_CHANGED',
			bet.player_id,
			this.getBetValues(bet.player_id)
		);
		this.historyManager.SendAndSaveToHistory(roomCode, 'CHANGE_POT', this.getPot(roomCode));
	}

	private clearBetFromPlayer(roomCode: GameCode, id: PlayerId): void {
		this.bets.set(
			roomCode,
			(this.bets.get(roomCode) ?? []).filter((x) => x.player_id != id)
		);

		this.historyManager.SendAndSaveToHistory(roomCode, 'BET_CHANGED', id, 0);
		this.historyManager.SendAndSaveToHistory(roomCode, 'CHANGE_POT', this.getPot(roomCode));
	}

	private getPot(roomCode: GameCode): number {
		let pot = 0;

		if (!this.bets.get(roomCode)) {
			this.bets.set(roomCode, []);
		}

		this.bets.get(roomCode)!.forEach((element) => {
			pot += element.bet;
		});

		return pot;
	}

	private announceWinner(roomCode: GameCode, ...wonPlayers: PlayerId[]): void {
		if (wonPlayers.length == 1) {
			this.playerManager.adjustChips(
				roomCode,
				wonPlayers.at(0)!,
				this.playerManager.getChips(wonPlayers.at(0)!) + this.getPot(roomCode)
			);
			this.flushChips(roomCode);
			return;
		}

		const players = this.playerManager
			.getPlayersByRoom(roomCode)
			.filter((x) => x.status !== MemberStatus.PLEITE)
			.map((player) => ({
				playerId: player.playerId,
				bet: this.getBetValues(player.playerId),
				chips: this.playerManager.getChips(player.playerId)
			}));

		const sidePots: SidePot[] = SidePotHelper.calculateSidePots(players);
		const result = SidePotHelper.distributeChips(
			sidePots,
			wonPlayers,
			this.playerManager.getPlayingPlayers(roomCode).map((x) => x.playerId)
		);

		result.forEach((result) => {
			this.playerManager.adjustChips(
				roomCode,
				result.playerId,
				this.playerManager.getChips(result.playerId) + result.chipsWon
			);
		});

		this.flushChips(roomCode);
	}

	private flushChips(roomCode: GameCode): void {
		this.playerManager.getPlayersByRoom(roomCode)?.forEach((player) => {
			this.playerManager.adjustChips(
				roomCode,
				player.playerId,
				this.playerManager.getChips(player.playerId) - this.getBetValues(player.playerId)
			);
			this.clearBetFromPlayer(roomCode, player.playerId);
		});
	}
}
