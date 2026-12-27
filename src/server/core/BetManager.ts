import type { Bet, SidePot } from '../entities/Bet.ts';
import type PlayerManager from './PlayerManager.ts';
import type { QuizPokerEventBus } from '@server/eventbus/Events.ts';
import { SidePotHelper } from '@server/utils/SidePotHelper.ts';
import { MemberStatus } from '@poker-lib/enums/MemberStatus.ts';
import { ArrayUtils } from '@poker-lib/utils/ArrayUtils.ts';
import type { HistoryManager } from './HistoryManager.ts';
import type { GameCode, PlayerId } from '@poker-lib/message/OpaqueTypes.ts';
import { MemberAction } from '@poker-lib/enums/MemberAction.ts';

export default class BetManager {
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

		this.eventBus.on('PLAYER-WON-ROUND', ({ room, players }) =>
			this.announceWinner(room, ...players)
		);
	}

	public deleteRoom(roomCode: GameCode): void {
		this.bets.delete(roomCode);
	}

	/// Der Gamemaster setzt den Gesamteinsatz eines Spielers direkt
	public setBet(roomCode: GameCode, playerId: PlayerId, totalBet: number): void {
		this.addBet(roomCode, { player_id: playerId, bet: totalBet - this.getBetValues(playerId) });
	}

	public fold(playerId: PlayerId): void {
		const roomCode = this.playerManager.getRoomCodeByPlayerId(playerId);
		if (!roomCode) {
			return;
		}

		this.historyManager.SendToRoom(roomCode, 'SHOW_TOAST', playerId, MemberAction.FOLDED);
	}

	public check(playerId: PlayerId): void {
		const betValues = this.getBetValues(playerId);
		const roomCode = this.playerManager.getRoomCodeByPlayerId(playerId);
		if (!roomCode) {
			return;
		}

		if (betValues < this.getHighestBet(roomCode)) {
			this.call(playerId);
			return;
		}

		this.historyManager.SendToRoom(roomCode, 'SHOW_TOAST', playerId, MemberAction.CHECK);
	}

	public call(playerId: PlayerId): void {
		const betValues = this.getBetValues(playerId);
		const roomCode = this.playerManager.getRoomCodeByPlayerId(playerId);
		if (!roomCode) {
			return;
		}

		// Gecallt wird immer auf den höchsten Einsatz im Raum, nicht auf den Einsatz des
		// letzten Spielers. Sonst callen alle nach einem kleineren All-in zu wenig.
		const bet: Bet = {
			player_id: playerId,
			bet: this.getHighestBet(roomCode) - betValues
		};
		this.addBet(roomCode, bet);

		// addBet kürzt den Einsatz bei zu wenig Chips (All-in), daher bet.bet anzeigen
		this.historyManager.SendToRoom(roomCode, 'SHOW_TOAST', playerId, MemberAction.CALL, bet.bet);
	}

	public raise(playerId: PlayerId, valueRaisedTo: number): void {
		const betValues = this.getBetValues(playerId);
		const valueRaised = valueRaisedTo - betValues;
		const roomCode = this.playerManager.getRoomCodeByPlayerId(playerId);
		if (!roomCode) {
			return;
		}

		this.addBet(roomCode, { player_id: playerId, bet: valueRaised });

		this.historyManager.SendToRoom(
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
		const bets = roomCode ? this.bets.get(roomCode) : undefined;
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

		this.bets.set(roomCode, [...(this.bets.get(roomCode) ?? []), bet]);

		this.historyManager.SendAndSaveToHistory(
			roomCode,
			'BET_CHANGED',
			bet.player_id,
			this.getBetValues(bet.player_id)
		);
		this.historyManager.SendAndSaveToHistory(roomCode, 'CHANGE_POT', this.getPot(roomCode));
	}

	/// Entfernt die Einsätze eines Spielers, z.B. wenn er das Spiel verlässt
	public clearBetFromPlayer(roomCode: GameCode, id: PlayerId): void {
		this.bets.set(
			roomCode,
			(this.bets.get(roomCode) ?? []).filter((x) => x.player_id != id)
		);

		this.historyManager.SendAndSaveToHistory(roomCode, 'BET_CHANGED', id, 0);
		this.historyManager.SendAndSaveToHistory(roomCode, 'CHANGE_POT', this.getPot(roomCode));
	}

	private getPot(roomCode: GameCode): number {
		return ArrayUtils.sumField(this.bets.get(roomCode) ?? [], 'bet');
	}

	private announceWinner(roomCode: GameCode, ...wonPlayers: PlayerId[]): void {
		if (wonPlayers.length == 1) {
			const winner = wonPlayers[0];
			this.historyManager.SendToRoom(roomCode, 'ROUND_WON', [
				{ playerId: winner, chips: this.getPot(roomCode) }
			]);
			this.playerManager.adjustChips(
				roomCode,
				winner,
				this.playerManager.getChips(winner) + this.getPot(roomCode)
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

		// Wer nur seinen eigenen Einsatz aus einem Side-Pot zurückbekommt, hat nichts gewonnen
		this.historyManager.SendToRoom(
			roomCode,
			'ROUND_WON',
			result
				.filter(
					(x) => wonPlayers.includes(x.playerId) || x.chipsWon > this.getBetValues(x.playerId)
				)
				.map((x) => ({ playerId: x.playerId, chips: x.chipsWon }))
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
		this.playerManager.getPlayersByRoom(roomCode).forEach((player) => {
			this.playerManager.adjustChips(
				roomCode,
				player.playerId,
				this.playerManager.getChips(player.playerId) - this.getBetValues(player.playerId)
			);
			this.clearBetFromPlayer(roomCode, player.playerId);
		});

		// Nach der Auszahlung beginnt die nächste Frage mit einem leeren Pot
		this.bets.set(roomCode, []);
		this.historyManager.SendAndSaveToHistory(roomCode, 'CHANGE_POT', 0);
	}
}
