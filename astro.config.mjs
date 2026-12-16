import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import cloudflare from '@astrojs/cloudflare';

// Marketing pages are pre-built HTML. Pages and routes that export `prerender = false`
// (sign-in, account, learning portal, studio, checkout, APIs) run on Cloudflare at request time.
export default defineConfig({
  site: 'https://shivshield.com',
  output: 'static',
  adapter: cloudflare({ imageService: 'passthrough' }),
  trailingSlash: 'never',
  build: { format: 'file', inlineStylesheets: 'never' },
  // Prism uses CSS classes; Shiki would add inline styles that our Content Security Policy blocks.
  markdown: { syntaxHighlight: 'prism' },
  // Small font files would otherwise be inlined as data: URLs, which the font-src 'self' policy blocks.
  vite: { build: { assetsInlineLimit: 0 } },
  integrations: [
    sitemap({ filter: (page) => !/\/(thank-you|404|login|register|forgot-password|reset-password)/.test(page) }),
  ],
});
