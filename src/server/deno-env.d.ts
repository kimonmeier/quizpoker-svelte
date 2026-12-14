// Nur für svelte-check und tsc, die das Deno-Objekt nicht kennen. Zur Laufzeit stellt
// Deno das echte Objekt bereit, deno selbst lädt diese Datei nicht.
declare namespace Deno {
	const env: {
		get(key: string): string | undefined;
	};
}
