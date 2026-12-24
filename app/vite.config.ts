import { defineConfig, type Plugin } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));

// Base path: '/' locally, '/<repo>/' on GitHub Pages. Set with VITE_BASE.
const rawBase = process.env.VITE_BASE || '/';
const base = rawBase.endsWith('/') ? rawBase : rawBase + '/';

// Public Supabase settings are read at build time from ../app-env.json
// (written by the backend agent). Only the publishable key may ever be here.
const envFile = resolve(here, '../app-env.json');
let supabaseUrl = 'https://hzgcpyjuklxfzatswvlv.supabase.co';
let publishableKey = 'PUBLISHABLE_KEY_PLACEHOLDER';
if (existsSync(envFile)) {
  const j = JSON.parse(readFileSync(envFile, 'utf8'));
  if (j.supabaseUrl) supabaseUrl = j.supabaseUrl;
  if (j.publishableKey) publishableKey = j.publishableKey;
} else if (!process.env.VITE_MOCK) {
  console.warn('\n[seder] ../app-env.json not found: building with PUBLISHABLE_KEY_PLACEHOLDER. The real backend will not work until it exists.\n');
}

// GitHub Pages SPA fallback: 404.html sends any deep link to index.html?p=<path>,
// and a tiny inline script in index.html restores the real URL before the app boots.
function ghPagesFallback(): Plugin {
  return {
    name: 'gh-pages-404',
    apply: 'build',
    generateBundle() {
      const html = `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>טוען…</title><script>
(function(){var b=${JSON.stringify(base)};var l=location;var rest=l.pathname.indexOf(b)===0?l.pathname.slice(b.length):l.pathname.replace(/^\\//,'');
l.replace(b+'?p='+encodeURIComponent(rest+l.search)+l.hash);})();
</script></head><body></body></html>`;
      this.emitFile({ type: 'asset', fileName: '404.html', source: html });
    },
  };
}

const isMock = process.env.VITE_MOCK === '1';

// Dev server only (`npm run dev:mock`): show lesson files that live OUTSIDE this repository.
//   VITE_DEV_LESSON_PATH=/abs/path/lesson.json[,/abs/path/other.json] npm run dev:mock
// The files are read when a page is served and handed to the mock API through a global
// (see devLessons() in src/api/mock.ts). `apply: 'serve'` keeps this out of every build,
// so lesson text can never end up in dist/.
function devLessonFiles(): Plugin {
  return {
    name: 'seder-dev-lesson',
    apply: 'serve',
    transformIndexHtml() {
      const paths = (process.env.VITE_DEV_LESSON_PATH || '').split(',').map((p) => p.trim()).filter(Boolean);
      if (!isMock || !paths.length) return [];
      const lessons = paths.filter((p) => existsSync(p)).map((p) => JSON.parse(readFileSync(p, 'utf8')));
      const json = JSON.stringify(lessons).replace(/</g, '\\u003c');
      return [{ tag: 'script', children: `window.__SEDER_DEV_LESSONS__=${json};`, injectTo: 'head-prepend' }];
    },
  };
}

export default defineConfig({
  base,
  resolve: {
    alias: { '@api-impl': resolve(here, isMock ? 'src/api/mock.ts' : 'src/api/real.ts') },
  },
  define: {
    __SUPABASE_URL__: JSON.stringify(supabaseUrl),
    __SUPABASE_KEY__: JSON.stringify(publishableKey),
  },
  plugins: [
    preact(),
    devLessonFiles(),
    ghPagesFallback(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icons/*.png', 'icons/*.svg'],
      manifest: {
        name: 'פכמיסט',
        short_name: 'פכמיסט',
        description: 'אתר לימוד פרטי',
        lang: 'he',
        dir: 'rtl',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#14213d',
        theme_color: '#14213d',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // App shell only. Lesson content is cached separately in IndexedDB after sign-in.
        globPatterns: ['**/*.{js,css,html,woff2,png,svg}'],
        // the lazy pdf-lib chunk (~420 kB, only used while uploading photos) stays out of the precache
        globIgnores: ['**/splash/*', '**/KaTeX_*', '**/404.html', '**/pdflib-*.js'],
        navigateFallback: base + 'index.html',
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: ({ url }) => /KaTeX_.*\.woff2$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'katex-fonts', expiration: { maxEntries: 30 } },
          },
        ],
      },
    }),
  ],
  build: {
    target: 'es2020',
    sourcemap: false,
    assetsInlineLimit: 0,
    rollupOptions: {
      output: {
        chunkFileNames: (chunk) => (chunk.moduleIds?.some((id) => id.includes('/pdf-lib/')) ? 'assets/pdflib-[hash].js' : 'assets/[name]-[hash].js'),
      },
    },
  },
  preview: { port: 4173, strictPort: true },
});
