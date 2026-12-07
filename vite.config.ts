import { fileURLToPath, URL } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const { VITE_SITE_URL } = loadEnv(mode, process.cwd());
  const siteUrl = VITE_SITE_URL?.trim();
  const canonical = siteUrl ? new URL(siteUrl) : undefined;

  if (canonical) {
    if (!['https:', 'http:'].includes(canonical.protocol) || canonical.search || canonical.hash) {
      throw new Error('VITE_SITE_URL debe ser una URL HTTP(S) pública sin parámetros ni fragmento.');
    }
    if (!canonical.pathname.endsWith('/')) canonical.pathname += '/';
  }

  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'portfolio-metadata',
        transformIndexHtml: {
          order: 'pre',
          handler(html) {
            if (!canonical) return html;

            return {
              html: html.replace('%BASE_URL%social-card.jpg', new URL('social-card.jpg', canonical).href),
              tags: [
                { tag: 'link', attrs: { rel: 'canonical', href: canonical.href } },
                { tag: 'meta', attrs: { property: 'og:url', content: canonical.href } },
              ],
            };
          },
        },
      },
    ],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
  };
});
