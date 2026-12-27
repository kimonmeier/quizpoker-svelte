import { FragenPhase } from '@poker-lib/enums/FragenPhase';
import type { Frage } from '../models/Frage';
import { NumberUtils } from '@poker-lib/utils/NumberUtils';

export const PHASE_LABELS: Record<FragenPhase, string> = {
	[FragenPhase.FRAGE]: 'Frage',
	[FragenPhase.RUNDE_1]: 'Hinweis 1',
	[FragenPhase.RUNDE_2]: 'Hinweis 2',
	[FragenPhase.ANTWORT]: 'Antwort',
	[FragenPhase.PAUSE]: 'Pause'
};

const NEXT_PHASE: Partial<Record<FragenPhase, FragenPhase>> = {
	[FragenPhase.FRAGE]: FragenPhase.RUNDE_1,
	[FragenPhase.RUNDE_1]: FragenPhase.RUNDE_2,
	[FragenPhase.RUNDE_2]: FragenPhase.ANTWORT
};

export type NextStep =
	| { kind: 'question'; frage: Frage }
	| { kind: 'phase'; phase: FragenPhase }
	| { kind: 'winner' }
	/// Gerade gibt es für den Gamemaster nichts zu tun oder es fehlt noch etwas
	| { kind: 'wait'; reason: string };

export interface FlowState {
	phase: FragenPhase;
	hasFrage: boolean;
	pot: number;
	/// Name des Spielers am Zug, null zwischen den Setzrunden
	playerInControl: string | null;
	/// Spieler, die in der laufenden Frage noch dabei sind
	playingPlayers: number;
	playersWithChips: number;
	fragen: Frage[];
}

/// Der eine Schritt, der im Ablauf als Nächstes dran ist
export function getNextStep(state: FlowState): NextStep {
	const isRunning = state.hasFrage && state.phase != FragenPhase.PAUSE;

	if (isRunning && state.playerInControl != null) {
		return { kind: 'wait', reason: `Setzrunde läuft: ${state.playerInControl} ist am Zug` };
	}

	// Nach der Auszahlung ist der Pot leer
	if (isRunning && state.phase == FragenPhase.ANTWORT && state.pot > 0) {
		return { kind: 'winner' };
	}

	const nextPhase = NEXT_PHASE[state.phase];
	if (isRunning && nextPhase) {
		// Haben alle anderen gefoldet, braucht es keine Hinweise mehr
		const onlyOneLeft = state.pot > 0 && state.playingPlayers <= 1;
		return { kind: 'phase', phase: onlyOneLeft ? FragenPhase.ANTWORT : nextPhase };
	}

	if (state.playersWithChips < 2) {
		return { kind: 'wait', reason: 'Es braucht mindestens zwei Spieler mit Chips' };
	}

	const frage = getNextFrage(state.fragen);
	return frage
		? { kind: 'question', frage }
		: { kind: 'wait', reason: 'Keine ungespielte Frage mehr, füge eine neue hinzu' };
}

export function getNextFrage(fragen: Frage[]): Frage | undefined {
	return fragen.find((x) => !x.played && validateFrage(x) == null);
}

/// Gibt zurück, was an der Frage fehlt, oder null, wenn sie spielbar ist
export function validateFrage(frage: Omit<Frage, 'id'>): string | null {
	if (!frage.frage?.trim()) {
		return 'Frage fehlt';
	}
	if (!frage.hinweis_1?.trim()) {
		return 'Hinweis 1 fehlt';
	}
	if (!frage.hinweis_2?.trim()) {
		return 'Hinweis 2 fehlt';
	}
	if (!frage.answer?.trim()) {
		return 'Antwort fehlt';
	}
	if (!Number.isFinite(NumberUtils.parseAnswer(frage.answer))) {
		return 'Die Antwort muss eine Zahl sein';
	}
	return null;
}

/// Liest exportierte Fragen ein. Wirft einen Fehler, wenn der Text keine Liste von Fragen ist.
export function parseFragen(json: string): Frage[] {
	const fragen: unknown = JSON.parse(json);
	if (!Array.isArray(fragen) || fragen.some((x) => typeof x !== 'object' || x === null)) {
		throw new Error('Keine Liste von Fragen');
	}

	const text = (value: unknown) => (value == null ? '' : String(value));
	return fragen.map((x) => ({
		id: crypto.randomUUID(),
		frage: text(x.frage),
		einheit: text(x.einheit),
		hinweis_1: text(x.hinweis_1),
		hinweis_2: text(x.hinweis_2),
		answer: text(x.answer)
	}));
}
