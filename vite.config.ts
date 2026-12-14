import { sveltekit } from '@sveltejs/kit/vite';
import path from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
	resolve: {
		alias: {
			'@server': path.resolve('src/server/'),
			'@poker-lib': path.resolve('src/lib/'),
			'@client': path.resolve('src/client/')
		}
	},
	plugins: [sveltekit()],
	server: {
		proxy: {
			'/socket.io': {
				target: 'http://localhost:3000/socket.io',
				changeOrigin: true,
				secure: false,
				ws: true,
				configure: (proxy) => {
					proxy.on('error', (err) => {
						console.log('proxy error', err);
					});
				}
			}
		}
	}
});
