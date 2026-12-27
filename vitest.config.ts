import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
	resolve: {
		alias: {
			'@server': path.resolve('src/server/'),
			'@poker-lib': path.resolve('src/lib/'),
			'@client': path.resolve('src/client/')
		}
	},
	test: {
		include: ['src/**/*.test.ts'],
		// Der Server loggt abgelehnte Events, das würde die Ausgabe der Tests überdecken
		silent: true
	}
});
