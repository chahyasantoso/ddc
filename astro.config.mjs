// @ts-check
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

import cloudflare from '@astrojs/cloudflare';

// https://astro.build/config
export default defineConfig({
  output: 'server',
  // The one address that search engines should show. Previews and `/?polos` point to it too.
  site: 'https://ddc-7zx.pages.dev',
  integrations: [react()],
  // RODA's address while it was a proposal. Links to it still work.
  redirects: { '/roda': { status: 302, destination: '/' } },

  vite: {
    plugins: [tailwindcss()],
    server: {
      watch: {
        ignored: ['**/.wrangler/**']
      }
    }
  },

  adapter: cloudflare(),
});