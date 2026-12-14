import { App } from '@server/core/App.ts';

// Ein Fehler in einem einzelnen Event darf nicht den ganzen Server und damit alle
// laufenden Spiele beenden
globalThis.addEventListener('error', (event) => {
	console.error('Unbehandelter Fehler:', event.error);
	event.preventDefault();
});
globalThis.addEventListener('unhandledrejection', (event) => {
	console.error('Unbehandelte Promise-Ablehnung:', event.reason);
	event.preventDefault();
});

const app = new App();
app.startApp();
