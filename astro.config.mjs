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
  // RODA's address while it was a proposal, and that of the first version of the site. Links to them still work.
  redirects: {
    '/roda': { status: 302, destination: '/' },
    '/versi-1': { status: 302, destination: '/' },
  },

  vite: {
    // Whether this is the build of the live site. Previews share its database.
    define: { __LIVE_BUILD__: JSON.stringify(process.env.CF_PAGES_BRANCH === 'master') },
    plugins: [tailwindcss()],
    server: {
      watch: {
        ignored: ['**/.wrangler/**']
      }
    }
  },

  adapter: cloudflare(),
});