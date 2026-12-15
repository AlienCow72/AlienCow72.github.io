import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://aliencow72.github.io',
  base: '/',
  output: 'static',
  trailingSlash: 'always',
  integrations: [
    sitemap({
      filter: (page) => !new URL(page).pathname.startsWith('/prototype/'),
    }),
  ],
  server: {
    allowedHosts: ['kys-m2-macbook-pro.tail5e62a5.ts.net'],
  },
  devToolbar: { enabled: false },
});
