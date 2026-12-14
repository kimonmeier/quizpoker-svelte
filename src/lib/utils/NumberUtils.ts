export class NumberUtils {
	/// Liest eine Antwort als Zahl, z.B. "1500", "1'500", "1 500", "0.75" oder "3,5".
	/// Gibt NaN zurück, wenn der Text keine reine Zahl ist (z.B. "1.5 Mio").
	public static parseAnswer(text: string): number {
		let cleaned = text.trim().replace(/['’\s]/g, '');

		// Ein einzelnes Komma ist ein Dezimaltrennzeichen, mehrere sind Tausendertrennzeichen
		const commaCount = (cleaned.match(/,/g) ?? []).length;
		cleaned = commaCount == 1 ? cleaned.replace(',', '.') : cleaned.replaceAll(',', '');

		if (!/^-?\d+(\.\d+)?$/.test(cleaned)) {
			return Number.NaN;
		}

		return Number(cleaned);
	}
}
