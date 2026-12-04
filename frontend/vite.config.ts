import adapter from '@sveltejs/adapter-node';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    sveltekit({
      preprocess: vitePreprocess(),
      adapter: adapter(),
      // kit 3 removed the implicit $lib alias; keep the existing imports working.
      alias: { $lib: 'src/lib' },
      // Notice a redeploy while a tab is open and fall back to a full page navigation, so
      // the client never tries to fetch chunks from a build that no longer exists.
      version: { pollInterval: 60_000 }
    })
  ]
});
