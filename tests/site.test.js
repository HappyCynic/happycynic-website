// SPDX-FileCopyrightText: 2026 Happy Cynic Software LLC
// SPDX-License-Identifier: Apache-2.0

// Checks that the site still serves correctly under the local dev server (`npm run start`,
// Vite, with this repository's vite.config.mjs) and that every page's local links resolve.
// Run with `npm test`. Needs no network: it serves a temporary copy of the site on 127.0.0.1.
'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const REPO = path.resolve(__dirname, '..');
// Not part of the published site, or not pages.
const SKIP = new Set(['.git', 'node_modules', 'tests', 'openspec', '.claude', '.github', '.devcontainer']);
// What a browser sends for a page and for a stylesheet; Vite answers by request type.
const PAGE = { accept: 'text/html', 'sec-fetch-dest': 'document' };
const STYLE = { accept: 'text/css,*/*;q=0.1', 'sec-fetch-dest': 'style' };

let site; // temporary copy of the site, so the live-reload test can change files
let server;
let origin;

function copySite(dest) {
  fs.cpSync(REPO, dest, {
    recursive: true,
    filter: (src) => src === REPO || !SKIP.has(path.relative(REPO, src).split(path.sep)[0]),
  });
}

function pages(dir, base = dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return SKIP.has(e.name) ? [] : pages(full, base);
    return e.name.endsWith('.html') ? ['/' + path.relative(base, full).split(path.sep).join('/')] : [];
  });
}

// href/src values that point into this site (not external, mail, phone, data or in-page).
function localRefs(html) {
  const refs = [...html.matchAll(/\b(?:href|src)\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1]);
  return refs.filter((r) => !/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(r));
}

async function get(url, headers = {}) {
  const res = await fetch(url, { headers, redirect: 'follow' });
  return { res, body: Buffer.from(await res.arrayBuffer()) };
}

before(async () => {
  site = fs.mkdtempSync(path.join(os.tmpdir(), 'site-test-'));
  copySite(site);
  const { createServer } = await import('vite');
  server = await createServer({
    root: site,
    configFile: path.join(REPO, 'vite.config.mjs'),
    cacheDir: path.join(site, '.vite-cache'),
    logLevel: 'silent',
    server: { host: '127.0.0.1', port: 0, strictPort: false, open: false },
  });
  await server.listen();
  origin = `http://127.0.0.1:${server.httpServer.address().port}`;
});

after(async () => {
  await server?.close();
  if (site) fs.rmSync(site, { recursive: true, force: true });
});

test('the site has pages', () => {
  assert.ok(pages(site).includes('/index.html'), 'index.html is missing');
});

test('every page is served with the live-reload client injected and nothing else changed', async () => {
  for (const page of pages(site)) {
    const { res, body } = await get(origin + page, PAGE);
    assert.equal(res.status, 200, page);
    assert.match(res.headers.get('content-type') ?? '', /text\/html/, page);
    const served = body.toString('utf8');
    const client = /<script type="module" src="\/@vite\/client"><\/script>\s*/;
    assert.match(served, client, `${page}: live-reload client missing`);
    const raw = fs.readFileSync(path.join(site, page), 'utf8');
    assert.equal(served.replace(client, '').replace(/\s+/g, ''), raw.replace(/\s+/g, ''), `${page}: served HTML differs from the file`);
  }
});

test('every page declares lang="en" and a viewport', () => {
  for (const page of pages(site)) {
    const html = fs.readFileSync(path.join(site, page), 'utf8');
    assert.match(html, /<html[^>]*\blang="en"/i, `${page}: no lang="en"`);
    assert.match(html, /<meta[^>]*name="viewport"/i, `${page}: no viewport meta`);
  }
});

test('every local link and asset resolves and is served unchanged, as GitHub Pages would', async () => {
  const broken = [];
  for (const page of pages(site)) {
    const html = fs.readFileSync(path.join(site, page), 'utf8');
    for (const ref of localRefs(html)) {
      const url = new URL(ref, origin + page);
      url.hash = '';
      url.search = '';
      const isCss = url.pathname.endsWith('.css');
      const { res, body } = await get(url, isCss ? STYLE : PAGE);
      if (res.status !== 200) {
        broken.push(`${page} -> ${ref} (${res.status})`);
        continue;
      }
      let file = path.join(site, decodeURIComponent(url.pathname));
      if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
      if (!file.endsWith('.html') && !body.equals(fs.readFileSync(file))) {
        broken.push(`${page} -> ${ref} (served content differs from the file)`);
      }
    }
  }
  assert.deepEqual(broken, []);
});

test('a missing page is a 404, not a fallback to index.html', async () => {
  const { res } = await get(`${origin}/no-such-page-${Date.now()}.html`, PAGE);
  assert.equal(res.status, 404);
});

// Live reload: Vite's HMR channel. Needs the global WebSocket (Node 22+).
async function hmrSocket() {
  const { body } = await get(`${origin}/@vite/client`);
  const token = body.toString('utf8').match(/const wsToken = "([^"]+)"/)?.[1];
  assert.ok(token, 'HMR token not found in /@vite/client');
  const ws = new WebSocket(`${origin.replace('http', 'ws')}/?token=${token}`, 'vite-hmr');
  const messages = [];
  const waiters = [];
  ws.addEventListener('message', (e) => {
    const msg = JSON.parse(e.data);
    if (msg.type === 'connected') return;
    messages.push(msg);
    waiters.splice(0).forEach((w) => w());
  });
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });
  // Resolves with the first message (from now on) that matches.
  ws.next = (match, timeoutMs = 10000) => {
    messages.length = 0;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('no live-reload message')), timeoutMs);
      const check = () => {
        const found = messages.find(match);
        if (found) {
          clearTimeout(timer);
          resolve(found);
        } else waiters.push(check);
      };
      check();
    });
  };
  return ws;
}

test('live reload: an HTML change reloads the page, a CSS change hot-swaps the stylesheet', async () => {
  const ws = await hmrSocket();
  try {
    const page = path.join(site, 'live-reload-check.html');
    const css = path.join(site, 'live-reload-check.css');
    fs.writeFileSync(page, '<p>first</p>');
    fs.writeFileSync(css, 'p { color: red; }');
    await new Promise((r) => setTimeout(r, 300)); // let the watcher pick up the new files
    await get(`${origin}/live-reload-check.css`, STYLE); // as a page's <link> would

    let msg = ws.next((m) => m.type === 'full-reload');
    fs.writeFileSync(page, '<p>changed</p>');
    assert.equal((await msg).type, 'full-reload');

    msg = ws.next((m) => m.type === 'update' || m.type === 'full-reload');
    fs.writeFileSync(css, 'p { color: blue; }');
    const update = await msg;
    assert.equal(update.type, 'update');
    assert.ok(update.updates.some((u) => u.type === 'css-update' && u.path.startsWith('/live-reload-check.css')));
  } finally {
    ws.close();
  }
});
