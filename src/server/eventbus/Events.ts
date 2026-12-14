import type { FragenPhase } from '@poker-lib/enums/FragenPhase.ts';
import type { GameCode, PlayerId } from '@poker-lib/message/OpaqueTypes.ts';
import type { EventBus } from './EventBus.ts';

/// Events zwischen den Managern auf dem Server
export type EventDeclaration = {
	'PHASE-TRIGGERED': { phase: FragenPhase; room: GameCode };
	'NEXT-QUESTION': { room: GameCode };
	'PLAYER-WON-ROUND': { players: PlayerId[]; room: GameCode };
	'TRIGGER-NEXT-PHASE': { room: GameCode };
	'BIG-BLIND-SET': { bigBlind: PlayerId; room: GameCode };
};

export type QuizPokerEventBus = EventBus<EventDeclaration>;
