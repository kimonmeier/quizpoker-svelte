import { get } from 'svelte/store';
import { START_BIG_BLIND } from '@poker-lib/GameConstants';
import type { FragenPhase } from '@poker-lib/enums/FragenPhase';
import type { PlayerId } from '@poker-lib/message/OpaqueTypes';
import type { Frage } from '../models/Frage';
import {
	gameMasterFragen,
	nextBigBlindAmount,
	nextBigBlindPlayerId
} from '../stores/GameMasterStore';
import { chipStore, gameCode } from '../stores/GameStore';
import { playerStore } from '../stores/PlayerStore';
import { App } from './GameManager';

const room = () => get(gameCode)!;
const socket = () => App.getInstance().Socket;

/// Der gewählte Big Blind, sonst der erste Spieler mit Chips
function getBigBlindPlayerId(): PlayerId | undefined {
	const chips = get(chipStore);
	const players = get(playerStore).filter(
		(player) => (chips.find((x) => x.playerId == player.id)?.chips ?? 0) > 0
	);
	return (players.find((x) => x.id == get(nextBigBlindPlayerId)) ?? players.at(0))?.id;
}

export const GameMasterActions = {
	/// Die Frage muss vollständig sein, siehe validateFrage
	playQuestion: (frage: Frage) => {
		const bigBlind = getBigBlindPlayerId();
		if (!bigBlind) {
			return;
		}

		socket().emit(
			'PLAY_QUESTION',
			room(),
			bigBlind,
			get(nextBigBlindAmount) ?? START_BIG_BLIND,
			frage.frage,
			frage.hinweis_1 ?? '',
			frage.hinweis_2 ?? '',
			frage.answer ?? '',
			frage.einheit
		);
		gameMasterFragen.update((fragen) =>
			fragen.map((x) => (x.id == frage.id ? { ...x, played: true } : x))
		);
	},
	changePhase: (phase: FragenPhase) => socket().emit('CHANGE_PHASE', room(), phase),
	/// Die Blinds der nächsten Frage schlägt danach der Server mit NEXT_BLINDS vor
	drawWinner: () => socket().emit('DRAW_WINNER', room()),
	setAutomaticPhaseChanging: (activated: boolean) =>
		socket().emit('CHANGE_AUTOMATIC_PHASE_CHANGING', room(), activated),
	setTurnSeconds: (seconds: number) => socket().emit('SET_TURN_SECONDS', room(), seconds),
	revealToCrowd: () => socket().emit('GAME_MASTER_REVEAL_SCHAETZUNGEN_TO_CROWD', room()),
	revealToPlayers: (playerId: PlayerId) =>
		socket().emit('GAME_MASTER_REVEAL_SCHAETZUNGEN_TO_PLAYERS', room(), playerId),
	toggleControl: (playerId: PlayerId) => socket().emit('GIVE_PLAYER_CONTROLS', room(), playerId),
	setChips: (playerId: PlayerId, chips: number) =>
		socket().emit('UPDATE_PLAYER_CHIPS', room(), playerId, chips),
	setBet: (playerId: PlayerId, bet: number) =>
		socket().emit('UPDATE_PLAYER_EINSATZ', room(), playerId, bet)
};
