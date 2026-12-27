import { describe, expect, it } from 'vitest';
import { FragenPhase } from '@poker-lib/enums/FragenPhase';
import type { Frage } from '../models/Frage';
import { getNextStep, parseFragen, validateFrage, type FlowState } from './GameFlow';

const frage: Frage = {
	id: '1',
	frage: 'Wie hoch ist der Mount Everest?',
	hinweis_1: 'Höher als der K2',
	hinweis_2: 'Niedriger als 9000',
	answer: "8'849"
};

const state = (changes: Partial<FlowState>): FlowState => ({
	phase: FragenPhase.PAUSE,
	hasFrage: false,
	pot: 0,
	playerInControl: null,
	playingPlayers: 3,
	playersWithChips: 3,
	fragen: [frage],
	...changes
});

const running = (phase: FragenPhase, changes: Partial<FlowState> = {}) =>
	state({ phase, hasFrage: true, pot: 150, ...changes });

describe('Nächster Schritt', () => {
	it('führt durch eine ganze Frage', () => {
		expect(getNextStep(state({}))).toEqual({ kind: 'question', frage });
		expect(getNextStep(running(FragenPhase.FRAGE))).toEqual({
			kind: 'phase',
			phase: FragenPhase.RUNDE_1
		});
		expect(getNextStep(running(FragenPhase.RUNDE_2))).toEqual({
			kind: 'phase',
			phase: FragenPhase.ANTWORT
		});
		expect(getNextStep(running(FragenPhase.ANTWORT))).toEqual({ kind: 'winner' });
		expect(getNextStep(running(FragenPhase.ANTWORT, { pot: 0 }))).toEqual({
			kind: 'question',
			frage
		});
	});

	it('wartet, solange ein Spieler am Zug ist', () => {
		expect(getNextStep(running(FragenPhase.RUNDE_1, { playerInControl: 'Anna' })).kind).toBe(
			'wait'
		);
	});

	it('geht direkt zur Antwort, wenn nur noch ein Spieler dabei ist', () => {
		expect(getNextStep(running(FragenPhase.RUNDE_1, { playingPlayers: 1 }))).toEqual({
			kind: 'phase',
			phase: FragenPhase.ANTWORT
		});
	});

	it('überspringt gespielte und unvollständige Fragen', () => {
		const next = { ...frage, id: '3' };
		const fragen = [{ ...frage, played: true }, { ...frage, id: '2', answer: 'viel' }, next];
		expect(getNextStep(state({ fragen }))).toEqual({ kind: 'question', frage: next });
		expect(getNextStep(state({ fragen: fragen.slice(0, 2) })).kind).toBe('wait');
	});

	it('braucht zwei Spieler mit Chips', () => {
		expect(getNextStep(state({ playersWithChips: 1 })).kind).toBe('wait');
	});
});

describe('Fragen', () => {
	it('meldet, was fehlt', () => {
		expect(validateFrage(frage)).toBeNull();
		expect(validateFrage({ ...frage, hinweis_2: ' ' })).toBe('Hinweis 2 fehlt');
		expect(validateFrage({ ...frage, answer: '1.5 Mio' })).toBe('Die Antwort muss eine Zahl sein');
	});

	it('importiert Fragen mit neuen IDs und Zahlen als Text', () => {
		const [imported] = parseFragen(JSON.stringify([{ ...frage, answer: 8849, played: true }]));
		expect(imported.answer).toBe('8849');
		expect(imported.id).not.toBe('1');
		expect(imported.played).toBeUndefined();
		expect(() => parseFragen('{"frage": 1}')).toThrow();
		expect(() => parseFragen('[1]')).toThrow();
	});
});
