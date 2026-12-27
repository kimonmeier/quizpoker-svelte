import type { QuizPokerEventBus } from '@server/eventbus/Events.ts';
import type { Frage } from '@server/entities/Frage.ts';
import type { HistoryManager } from './HistoryManager.ts';
import { FragenPhase } from '@poker-lib/enums/FragenPhase.ts';
import type { GameCode } from '@poker-lib/message/OpaqueTypes.ts';

/// Nach dieser Phase folgt automatisch die nächste, wenn eine Setzrunde fertig ist
const NEXT_PHASE: Partial<Record<FragenPhase, FragenPhase>> = {
	[FragenPhase.FRAGE]: FragenPhase.RUNDE_1,
	[FragenPhase.RUNDE_1]: FragenPhase.RUNDE_2,
	[FragenPhase.RUNDE_2]: FragenPhase.ANTWORT
};

export class RoundManager {
	private readonly eventBus: QuizPokerEventBus;
	private readonly historyManager: HistoryManager;

	private frage: Map<GameCode, Frage> = new Map();
	private currentPhase: Map<GameCode, FragenPhase> = new Map();
	/// Nur Räume mit einer eigenen Einstellung, ohne Eintrag ist der Wechsel an
	private changeAutomaticPhase: Map<GameCode, boolean> = new Map();

	public constructor(historyManager: HistoryManager, eventBus: QuizPokerEventBus) {
		this.historyManager = historyManager;
		this.eventBus = eventBus;

		this.eventBus.on('TRIGGER-NEXT-PHASE', ({ room }) => this.triggerNextPhase(room));
	}

	public deleteRoom(roomCode: GameCode): void {
		this.frage.delete(roomCode);
		this.currentPhase.delete(roomCode);
		this.changeAutomaticPhase.delete(roomCode);
	}

	public setAutomaticPhaseChanging(roomCode: GameCode, activated: boolean): void {
		this.changeAutomaticPhase.set(roomCode, activated);
	}

	public isAutomaticPhaseChanging(roomCode: GameCode): boolean {
		return this.changeAutomaticPhase.get(roomCode) ?? true;
	}

	public playNewQuestion(roomCode: GameCode, frage: Frage): void {
		this.frage.set(roomCode, frage);
		this.currentPhase.set(roomCode, FragenPhase.FRAGE);

		this.historyManager.SendAndSaveToHistory(
			roomCode,
			'DISPLAY_NEXT_QUESTION',
			frage.frage,
			frage.einheit
		);

		this.eventBus.emit('PHASE-TRIGGERED', { phase: FragenPhase.FRAGE, room: roomCode });
		this.eventBus.emit('NEXT-QUESTION', { room: roomCode });
	}

	public changePhase(roomCode: GameCode, phase: FragenPhase): void {
		const currentFrage = this.frage.get(roomCode);

		if (!currentFrage) {
			console.warn('Phasenwechsel ohne aktuelle Frage ignoriert:', roomCode);
			return;
		}

		this.showPhase(roomCode, phase, currentFrage);
	}

	private triggerNextPhase(roomCode: GameCode): void {
		if (!this.isAutomaticPhaseChanging(roomCode)) {
			return;
		}

		const currentFrage = this.frage.get(roomCode);
		const currentPhase = this.currentPhase.get(roomCode);

		if (!currentPhase || !currentFrage) {
			console.warn('Nächste Phase ohne aktuelle Frage angefordert:', roomCode);
			return;
		}

		// Nach der Antwort oder in der Pause gibt es keine automatische nächste Phase
		const nextPhase = NEXT_PHASE[currentPhase];
		if (!nextPhase) {
			return;
		}

		this.showPhase(roomCode, nextPhase, currentFrage);
	}

	private showPhase(roomCode: GameCode, phase: FragenPhase, frage: Frage): void {
		this.currentPhase.set(roomCode, phase);

		this.historyManager.SendAndSaveToHistory(
			roomCode,
			'DISPLAY_NEXT_PHASE',
			phase,
			this.textOfPhase(phase, frage)
		);

		this.eventBus.emit('PHASE-TRIGGERED', { phase, room: roomCode });
	}

	private textOfPhase(phase: FragenPhase, frage: Frage): string | undefined {
		switch (phase) {
			case FragenPhase.FRAGE:
				return frage.frage;
			case FragenPhase.RUNDE_1:
				return frage.hinweis1;
			case FragenPhase.RUNDE_2:
				return frage.hinweis2;
			case FragenPhase.ANTWORT:
				return frage.antwort;
			case FragenPhase.PAUSE:
				return undefined;
		}
	}
}
