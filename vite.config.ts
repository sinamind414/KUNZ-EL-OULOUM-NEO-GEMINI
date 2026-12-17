import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { build as esbuildBuild } from 'esbuild';
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import type { ManifestTransform } from 'workbox-build';

const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));

/**
 * Keeps only the critical app shell in the precache manifest:
 * every JS/CSS module statically referenced by `index.html`, plus the HTML,
 * manifest, notification SW script, icons and header avatar.
 * Lazy JS chunks, schemas, tutor JSON and fonts are served at runtime with
 * CacheFirst (configured in `runtimeCaching`) so the 4G install stays light.
 */
const criticalShellManifestTransform: ManifestTransform = (entries) => {
  const distDir = path.resolve(ROOT_DIR, 'dist');
  const critical = new Set<string>();
  try {
    const html = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
    for (const match of html.matchAll(/(?:src|href)="(\/[^"]+\.(?:js|css))"/g)) {
      critical.add(match[1].replace(/^\//, ''));
    }
  } catch {
    return { manifest: entries, warnings: ['index.html introuvable pour filtrer le precache'] };
  }
  const always = new Set([
    'index.html',
    'manifest.webmanifest',
    'sw-notifications.js',
    'assets/coach-sina/coach-avatar.png',
  ]);
  const manifest = entries.filter((entry) => {
    const url = entry.url.replace(/^\//, '');
    if (critical.has(url)) return true;
    if (always.has(url)) return true;
    if (/^icons\/.*\.png$/i.test(url)) return true;
    return false;
  });
  return { manifest, warnings: [] };
}

/**
 * Emits & serves the deterministic Capitaine Kunz El Ouloum tutor bases
 * (`tutor/lesson-index.json` and `tutor/knowledge.json`) without bundling them
 * into the initial JavaScript entry chunk.
 */
function tutorBasesJsonPlugin(): Plugin {
  let cached: { lecons: string; opus: string } | null = null;

  const generateBases = async (): Promise<{ lecons: string; opus: string }> => {
    if (cached) return cached;
    const cacheDir = path.resolve(ROOT_DIR, 'node_modules', '.cache');
    const outFile = path.join(cacheDir, 'kunz-emit-lesson-json.mjs');
    fs.mkdirSync(cacheDir, { recursive: true });
    await esbuildBuild({
      entryPoints: [path.resolve(ROOT_DIR, 'scripts', 'emit_lesson_index_json.ts')],
      bundle: true,
      platform: 'node',
      format: 'esm',
      outfile: outFile,
      logLevel: 'silent',
    });
    const mod = await import(`${pathToFileURL(outFile).href}?t=${Date.now()}`);
    cached = {
      lecons: JSON.stringify(mod.donnees),
      opus: JSON.stringify(mod.donneesOpus),
    };
    return cached;
  };

  return {
    name: 'kunz-tutor-bases-json',
    async generateBundle() {
      const bases = await generateBases();
      this.emitFile({ type: 'asset', fileName: 'tutor/lesson-index.json', source: bases.lecons });
      this.emitFile({ type: 'asset', fileName: 'tutor/knowledge.json', source: bases.opus });
    },
    configureServer(server) {
      const serveJson = (urlPath: string, key: 'lecons' | 'opus') => {
        server.middlewares.use(urlPath, async (_req, res, next) => {
          try {
            const bases = await generateBases();
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.setHeader('Cache-Control', 'no-cache');
            res.end(bases[key]);
          } catch (err) {
            next(err);
          }
        });
      };
      serveJson('/tutor/lesson-index.json', 'lecons');
      serveJson('/tutor/knowledge.json', 'opus');
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      tutorBasesJsonPlugin(),
      VitePWA({
        registerType: 'autoUpdate',
        // All public icons, fonts, schemas, and sw-notifications.js are already covered
        // by workbox.globPatterns below; keeping includeAssets empty and includeManifestIcons
        // false avoids duplicate entries in precacheAndRoute.
        includeAssets: [],
        includeManifestIcons: false,
        manifest: {
          id: '/',
          name: 'كوتش سينا — BAC SVT الجزائر',
          short_name: 'كوتش سينا',
          description:
            'منصة كوتش سينا التفاعلية لمراجعة علوم الطبيعة والحياة للبكالوريا الجزائرية مع مرشد المنهجية بدون إنترنت.',
          theme_color: '#0D9488',
          background_color: '#F8FAF9',
          display: 'standalone',
          orientation: 'any',
          start_url: '/',
          scope: '/',
          dir: 'rtl',
          lang: 'ar',
          categories: ['education'],
          icons: [
            {
              src: '/icons/icon-192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/icons/icon-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/icons/icon-512-maskable.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          importScripts: ['/sw-notifications.js'],
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          globPatterns: [
            '**/*.{js,css,html}',
            'icons/*.png',
            'assets/coach-sina/coach-avatar.png',
          ],
          globIgnores: [
            '**/audio/**',
            '**/assets/aistudio/**',
            '**/assets/generated/**',
            '**/tutor/*.json',
            '**/assets/images/schemas/**',
            '**/fonts/**',
          ],
          manifestTransforms: [criticalShellManifestTransform],
          maximumFileSizeToCacheInBytes: 16 * 1024 * 1024,
          navigateFallback: 'index.html',
          navigateFallbackDenylist: [
            /^\/api\//,
            /^\/health$/,
            /^\/audio\//,
            /^\/assets\//,
            /^\/icons\//,
            /^\/fonts\//,
            /^\/tutor\//,
            /^\/src\/assets\//,
            /^\/sw-notifications\.js$/,
            /^\/manifest\.webmanifest$/,
          ],
          runtimeCaching: [
            {
              urlPattern: ({ url, sameOrigin }) =>
                sameOrigin && /^\/audio\/.*\.mp3$/i.test(url.pathname),
              handler: 'CacheFirst',
              options: {
                cacheName: 'kunz-audio-clips',
                expiration: {
                  maxEntries: 650,
                  maxAgeSeconds: 60 * 60 * 24 * 180,
                },
                cacheableResponse: {
                  statuses: [200],
                },
              },
            },
            {
              // Lazy JS chunks (views, simulators, workers) — cached on first open.
              urlPattern: ({ url, sameOrigin }) =>
                sameOrigin && /^\/assets\/.*\.js$/i.test(url.pathname),
              handler: 'CacheFirst',
              options: {
                cacheName: 'kunz-lazy-chunks',
                expiration: {
                  maxEntries: 150,
                  maxAgeSeconds: 60 * 60 * 24 * 90,
                },
                cacheableResponse: {
                  statuses: [200],
                },
              },
            },
            {
              // Scientific schemas — fetched at first display, kept 90 days.
              urlPattern: ({ url, sameOrigin }) =>
                sameOrigin &&
                /^\/assets\/images\/schemas\/.*\.(?:png|jpe?g|webp|svg|gif|ico)$/i.test(
                  url.pathname,
                ),
              handler: 'CacheFirst',
              options: {
                cacheName: 'kunz-schemas-assets',
                expiration: {
                  maxEntries: 160,
                  maxAgeSeconds: 60 * 60 * 24 * 90,
                },
                cacheableResponse: {
                  statuses: [200],
                },
              },
            },
            {
              urlPattern: ({ url, sameOrigin }) =>
                sameOrigin &&
                /^\/(?:assets\/(?:aistudio|coach-sina|generated|images|svt)|src\/assets|icons)\/.*\.(?:png|jpe?g|webp|svg|ico)$/i.test(
                  url.pathname,
                ),
              handler: 'CacheFirst',
              options: {
                cacheName: 'kunz-media-assets',
                expiration: {
                  maxEntries: 500,
                  maxAgeSeconds: 60 * 60 * 24 * 180,
                },
                cacheableResponse: {
                  statuses: [200],
                },
              },
            },
            {
              urlPattern: ({ url, sameOrigin }) =>
                sameOrigin && /^\/fonts\/.*\.woff2?$/i.test(url.pathname),
              handler: 'CacheFirst',
              options: {
                cacheName: 'kunz-local-fonts',
                expiration: {
                  maxEntries: 20,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [200],
                },
              },
            },
            {
              urlPattern: ({ url, sameOrigin }) =>
                sameOrigin && /^\/tutor\/.*\.json$/i.test(url.pathname),
              handler: 'CacheFirst',
              options: {
                cacheName: 'kunz-tutor-bases',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 90,
                },
                cacheableResponse: {
                  statuses: [200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
          type: 'classic',
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(ROOT_DIR, 'dist');
          const srcAssets = path.resolve(ROOT_DIR, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    worker: {
      format: 'es' as const,
    },
    resolve: {
      alias: {
        '@': path.resolve(ROOT_DIR, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
