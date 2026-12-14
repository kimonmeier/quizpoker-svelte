export class UrlUtils {
	/// Gibt den Link zurück, wenn er eine gültige https-URL ist, sonst einen leeren String.
	/// Links landen als iframe im Overlay: ein javascript:-Link würde dort Code im Browser
	/// des Gamemasters und der Zuschauer ausführen.
	public static sanitizeHttpsUrl(link: unknown): string {
		if (typeof link !== 'string') {
			return '';
		}

		const trimmed = link.trim();

		try {
			return new URL(trimmed).protocol === 'https:' ? trimmed : '';
		} catch {
			return '';
		}
	}
}
