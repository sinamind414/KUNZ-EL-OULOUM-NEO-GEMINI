import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {
  CAPITAINE_VISAGE_URL,
  DIAGRAM_FLASHCARD_URL,
  DIAGRAM_QUIZ_URL,
  LOGO_URL,
  MASCOT_URL,
  MORCHID_LOGO_URL,
} from '../data/brandAssets';

const ROOT_DIR = process.cwd();
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const SW_NOTIF_PATH = path.join(PUBLIC_DIR, 'sw-notifications.js');

interface MockClient {
  url: string;
  focused: boolean;
  messages: unknown[];
  focus: () => Promise<void>;
  postMessage: (msg: unknown) => void;
}

function createSwSandbox(options?: {
  origin?: string;
  clients?: MockClient[];
  fetchResponses?: Record<string, { status: number; contentType: string; body?: string }>;
}) {
  const origin = options?.origin ?? 'https://kunz.dz';
  const listeners = new Map<string, Array<(event: unknown) => void>>();
  const shownNotifications: Array<{ title: string; opts: Record<string, unknown> }> = [];
  const openedWindows: string[] = [];
  const cachedEntries = new Map<string, { status: number; contentType: string }>();
  let skipWaitingCalled = false;

  const mockClients: MockClient[] = options?.clients ?? [];

  const mockCache = {
    async match(key: string) {
      return cachedEntries.has(key) ? { status: cachedEntries.get(key)!.status } : undefined;
    },
    async put(key: string, resp: { status: number; headers: { get: (k: string) => string | null } }) {
      cachedEntries.set(key, {
        status: resp.status,
        contentType: resp.headers.get('content-type') ?? '',
      });
    },
  };

  const sandbox: Record<string, unknown> = {
    URL,
    Promise,
    console,
    fetch: async (url: string) => {
      const cfg = options?.fetchResponses?.[url];
      if (!cfg) {
        return {
          ok: false,
          status: 404,
          headers: { get: () => 'text/plain' },
          clone() {
            return this;
          },
        };
      }
      return {
        ok: cfg.status >= 200 && cfg.status < 300,
        status: cfg.status,
        headers: {
          get: (k: string) => (k.toLowerCase() === 'content-type' ? cfg.contentType : null),
        },
        clone() {
          return this;
        },
      };
    },
    caches: {
      async open() {
        return mockCache;
      },
    },
    self: {} as Record<string, unknown>,
  };

  sandbox.self = {
    location: { origin },
    addEventListener(type: string, fn: (event: unknown) => void) {
      const list = listeners.get(type) ?? [];
      list.push(fn);
      listeners.set(type, list);
    },
    skipWaiting() {
      skipWaitingCalled = true;
      return Promise.resolve();
    },
    registration: {
      async showNotification(title: string, opts: Record<string, unknown>) {
        shownNotifications.push({ title, opts });
      },
    },
    clients: {
      async matchAll() {
        return mockClients;
      },
      async openWindow(url: string) {
        openedWindows.push(url);
      },
    },
  };

  const scriptCode = fs.readFileSync(SW_NOTIF_PATH, 'utf8');
  vm.runInNewContext(scriptCode, sandbox, { filename: 'sw-notifications.js' });

  const dispatch = async (type: string, eventObj: Record<string, unknown>) => {
    const waiters: Promise<unknown>[] = [];
    const wrapped = {
      ...eventObj,
      waitUntil(p: Promise<unknown>) {
        waiters.push(Promise.resolve(p));
      },
    };
    const handlers = listeners.get(type) ?? [];
    for (const h of handlers) {
      h(wrapped);
    }
    await Promise.all(waiters);
  };

  return {
    dispatch,
    shownNotifications,
    openedWindows,
    cachedEntries,
    wasSkipWaitingCalled: () => skipWaitingCalled,
  };
}

function walkFiles(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, out);
    else out.push(full);
  }
  return out;
}

function plain<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

test('sw-notifications.js sanitizes push URLs and blocks open-redirect / protocol-relative attacks', async () => {
  const sw = createSwSandbox();

  // Valid same-origin path
  await sw.dispatch('push', {
    data: {
      json: () => ({
        title: 'تذكير يومي',
        body: '3 دقائق فقط',
        url: '/?dailyReview=1&day=5',
      }),
    },
  });
  assert.equal(sw.shownNotifications.length, 1);
  assert.equal(sw.shownNotifications[0].opts.icon, '/icons/icon-192.png');
  assert.equal(sw.shownNotifications[0].opts.badge, '/icons/icon-192.png');
  assert.deepEqual(plain(sw.shownNotifications[0].opts.data), { url: '/?dailyReview=1&day=5' });

  // Protocol-relative open redirect attempt (//evil.com) -> neutralized
  await sw.dispatch('push', {
    data: {
      json: () => ({
        title: 'Test',
        url: '//evil.com/phish',
      }),
    },
  });
  assert.deepEqual(plain(sw.shownNotifications[1].opts.data), { url: '/?dailyReview=1' });

  // External origin + javascript: URI -> neutralized
  await sw.dispatch('push', {
    data: {
      json: () => ({
        title: 'Test2',
        url: 'https://attacker.example/steal',
      }),
    },
  });
  assert.deepEqual(plain(sw.shownNotifications[2].opts.data), { url: '/?dailyReview=1' });

  await sw.dispatch('push', {
    data: {
      json: () => ({
        title: 'Test3',
        url: 'javascript:alert(1)',
      }),
    },
  });
  assert.deepEqual(plain(sw.shownNotifications[3].opts.data), { url: '/?dailyReview=1' });
});

test('sw-notifications.js notificationclick enforces exact origin matching and handles dismiss/openWindow', async () => {
  const spoofedClient: MockClient = {
    url: 'https://kunz.dz.attacker.com/',
    focused: false,
    messages: [],
    async focus() {
      this.focused = true;
    },
    postMessage(msg) {
      this.messages.push(msg);
    },
  };
  const legitClient: MockClient = {
    url: 'https://kunz.dz/',
    focused: false,
    messages: [],
    async focus() {
      this.focused = true;
    },
    postMessage(msg) {
      this.messages.push(msg);
    },
  };

  const sw = createSwSandbox({ clients: [spoofedClient, legitClient] });

  // Clicking focuses ONLY the exact same-origin client, never the spoofed prefix domain
  let closed = false;
  await sw.dispatch('notificationclick', {
    action: '',
    notification: {
      close: () => {
        closed = true;
      },
      data: { url: '/?dailyReview=1' },
    },
  });
  assert.equal(closed, true);
  assert.equal(spoofedClient.focused, false);
  assert.equal(spoofedClient.messages.length, 0);
  assert.equal(legitClient.focused, true);
  assert.deepEqual(plain(legitClient.messages[0]), {
    type: 'KUNZ_START_DAILY_REVIEW',
    url: '/?dailyReview=1',
  });

  // Dismiss action closes notification without opening a window
  const swNoClients = createSwSandbox({ clients: [] });
  await swNoClients.dispatch('notificationclick', {
    action: 'dismiss',
    notification: { close: () => undefined, data: { url: '/?dailyReview=1' } },
  });
  assert.equal(swNoClients.openedWindows.length, 0);

  // Without existing clients, opens sanitized same-origin URL
  await swNoClients.dispatch('notificationclick', {
    action: '',
    notification: { close: () => undefined, data: { url: 'https://evil.com/x' } },
  });
  assert.deepEqual(swNoClients.openedWindows, ['/?dailyReview=1']);
});

test('sw-notifications.js handles SKIP_WAITING, PING, and rejects HTML cache poisoning during offline warm-up', async () => {
  const sw = createSwSandbox({
    fetchResponses: {
      '/tutor/lesson-index.json': { status: 200, contentType: 'application/json; charset=utf-8' },
      '/icons/icon-192.png': { status: 200, contentType: 'image/png' },
      '/assets/missing-schema.svg': { status: 200, contentType: 'text/html; charset=utf-8' },
      '/api/health': { status: 200, contentType: 'application/json' },
    },
  });

  await sw.dispatch('message', { data: { type: 'KUNZ_SKIP_WAITING' } });
  assert.equal(sw.wasSkipWaitingCalled(), true);

  const replies: unknown[] = [];
  await sw.dispatch('message', {
    data: { type: 'KUNZ_PING' },
    ports: [{ postMessage: (m: unknown) => replies.push(m) }],
  });
  assert.deepEqual(plain(replies), [{ ok: true, source: 'kunz-sw-notifications' }]);

  await sw.dispatch('message', {
    data: {
      type: 'KUNZ_WARM_OFFLINE_CACHE',
      urls: [
        '/tutor/lesson-index.json',
        '/icons/icon-192.png',
        '/assets/missing-schema.svg', // returns text/html -> MUST NOT poison cache
        '/api/health', // /api/* -> MUST NOT be cached
        'https://evil.example/payload.js', // cross-origin -> MUST NOT be cached
      ],
    },
  });

  assert.equal(sw.cachedEntries.has('/tutor/lesson-index.json'), true);
  assert.equal(sw.cachedEntries.has('/icons/icon-192.png'), true);
  assert.equal(sw.cachedEntries.has('/assets/missing-schema.svg'), false);
  assert.equal(sw.cachedEntries.has('/api/health'), false);
  assert.equal(sw.cachedEntries.has('https://evil.example/payload.js'), false);
});

test('all static asset URLs in brandAssets, index.html, and sw-notifications.js resolve to existing non-empty local files', () => {
  const brandUrls = [
    DIAGRAM_QUIZ_URL,
    DIAGRAM_FLASHCARD_URL,
    MASCOT_URL,
    LOGO_URL,
    MORCHID_LOGO_URL,
    CAPITAINE_VISAGE_URL,
  ];
  for (const url of brandUrls) {
    assert.ok(url.startsWith('/'), `Expected local offline-safe asset URL, got: ${url}`);
    const diskPath = path.join(PUBLIC_DIR, url.slice(1));
    assert.ok(fs.existsSync(diskPath), `Missing asset on disk: ${url}`);
    assert.ok(fs.statSync(diskPath).size > 0, `Empty asset on disk: ${url}`);
  }

  // Verify no obsolete duplicate public/manifest.json remains
  assert.equal(fs.existsSync(path.join(PUBLIC_DIR, 'manifest.json')), false);

  // Verify every root-relative static asset path across production src/ and index.html exists in public/ or src/assets/
  const publicSet = new Set(
    walkFiles(PUBLIC_DIR).map((f) => `/${path.relative(PUBLIC_DIR, f).split(path.sep).join('/')}`),
  );
  const srcAssetsDir = path.join(ROOT_DIR, 'src', 'assets');
  const srcAssetSet = new Set(
    walkFiles(srcAssetsDir).map((f) => `/${path.relative(ROOT_DIR, f).split(path.sep).join('/')}`),
  );

  const filesToScan = [
    ...walkFiles(path.join(ROOT_DIR, 'src')).filter(
      (f) => /\.(ts|tsx|css)$/.test(f) && !f.endsWith('.test.ts') && !f.endsWith('.test.tsx'),
    ),
    path.join(ROOT_DIR, 'index.html'),
    SW_NOTIF_PATH,
  ];
  const pathRe =
    /["'`(=](\/(?:assets|icons|fonts|audio|logo_[^"'`\s)]*|sw-notifications\.js)(?:\/[^"'`\s)]*)?)["'`)]/g;

  const missing: string[] = [];
  for (const file of filesToScan) {
    const text = fs.readFileSync(file, 'utf8');
    let m: RegExpExecArray | null;
    while ((m = pathRe.exec(text)) !== null) {
      const candidate = m[1].split('?')[0].split('#')[0];
      if (candidate.includes('${') || candidate.includes('*') || candidate.endsWith('/')) continue;
      if (!/\.[a-z0-9]{2,5}$/i.test(candidate)) continue;
      if (!publicSet.has(candidate) && !srcAssetSet.has(candidate)) {
        missing.push(`${candidate} (in ${path.relative(ROOT_DIR, file)})`);
      }
    }
  }
  assert.deepEqual(missing, [], `Broken asset paths detected: ${missing.join(', ')}`);
});
