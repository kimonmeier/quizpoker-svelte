import type { FragenPhase } from '@poker-lib/enums/FragenPhase.ts';
import type { GameCode, PlayerId } from '@poker-lib/message/OpaqueTypes.ts';
import type { EventBus } from './EventBus.ts';

/// Events zwischen den Managern auf dem Server
export type EventDeclaration = {
	'PHASE-TRIGGERED': { phase: FragenPhase; room: GameCode };
	'NEXT-QUESTION': { room: GameCode };
	'PLAYER-WON-ROUND': { players: PlayerId[]; room: GameCode };
	/// Der Spieler am Zug hat seine Zeit aufgebraucht
	'TURN-EXPIRED': { room: GameCode; playerId: PlayerId };
	'TRIGGER-NEXT-PHASE': { room: GameCode };
	'BIG-BLIND-SET': { bigBlind: PlayerId; room: GameCode };
	/// Der letzte Teilnehmer hat den Raum verlassen, alle Daten des Raums können weg
	'ROOM-CLOSED': { room: GameCode };
};

export type QuizPokerEventBus = EventBus<EventDeclaration>;
