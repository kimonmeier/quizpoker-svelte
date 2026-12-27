/// Chips, mit denen jeder Spieler startet
export const START_CHIPS = 10_000;

/// Um so viel muss ein Raise mindestens über dem höchsten Einsatz liegen.
/// Alle Einsätze sind Vielfache davon.
export const MINIMUM_RAISE_STEP = 50;

/// Big Blind der ersten Frage, solange der Gamemaster nichts anderes einstellt
export const START_BIG_BLIND = 100;

/// Um so viel steigt der Big Blind mit jeder neuen Frage mindestens.
/// Ein Raise muss mindestens um den Big Blind erhöhen, steigt also mit.
export const BLIND_INCREASE = 100;

/// Längste Zeit pro Zug in Sekunden, die der Gamemaster einstellen kann
export const MAX_TURN_SECONDS = 600;
