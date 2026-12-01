// SPDX-FileCopyrightText: 2026 Happy Cynic Software LLC
// SPDX-License-Identifier: Apache-2.0

// Checks that the site still serves correctly under the local dev server (`npm run start`,
// live-server) and that every page's local links resolve. Run with `npm test`. Needs no
// network: it serves a temporary copy of the site on 127.0.0.1.
'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { once } = require('node:events');
const liveServer = require('live-server');
const WebSocket = require('faye-websocket');

const REPO = path.resolve(__dirname, '..');
// Not part of the published site, or not pages.
const SKIP = new Set(['.git', 'node_modules', 'tests', 'openspec', '.claude', '.github', '.devcontainer']);

let site; // temporary copy of the site, so the live-reload tests can change files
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

async function start(options = {}) {
  const server = liveServer.start({
    root: site,
    host: '127.0.0.1',
    port: 0,
    open: false,
    logLevel: 0,
    wait: 50,
    ...options,
  });
  await once(server, 'listening');
  await once(liveServer.watcher, 'ready');
  return `http://127.0.0.1:${server.address().port}`;
}

function stop() {
  liveServer.shutdown();
  liveServer.server = null;
  liveServer.watcher = null;
}

before(async () => {
  site = fs.mkdtempSync(path.join(os.tmpdir(), 'site-test-'));
  copySite(site);
  origin = await start();
});

after(() => {
  stop();
  fs.rmSync(site, { recursive: true, force: true });
});

test('the site has pages', () => {
  assert.ok(pages(site).includes('/index.html'), 'index.html is missing');
});

test('every page is served with the live-reload script injected', async () => {
  for (const page of pages(site)) {
    const res = await fetch(origin + page);
    assert.equal(res.status, 200, page);
    assert.match(res.headers.get('content-type') ?? '', /text\/html/, page);
    assert.match(await res.text(), /Live reload enabled\./, `${page}: live-reload script missing`);
  }
});

test('every page declares lang="en" and a viewport', () => {
  for (const page of pages(site)) {
    const html = fs.readFileSync(path.join(site, page), 'utf8');
    assert.match(html, /<html[^>]*\blang="en"/i, `${page}: no lang="en"`);
    assert.match(html, /<meta[^>]*name="viewport"/i, `${page}: no viewport meta`);
  }
});

test('every local link and asset on every page resolves', async () => {
  const broken = [];
  for (const page of pages(site)) {
    const html = fs.readFileSync(path.join(site, page), 'utf8');
    for (const ref of localRefs(html)) {
      const url = new URL(ref, origin + page);
      url.hash = '';
      const res = await fetch(url, { redirect: 'follow' });
      await res.arrayBuffer();
      if (res.status !== 200) broken.push(`${page} -> ${ref} (${res.status})`);
    }
  }
  assert.deepEqual(broken, []);
});

test('a missing file is a 404', async () => {
  const res = await fetch(`${origin}/no-such-page-${Date.now()}.html`);
  await res.arrayBuffer();
  assert.equal(res.status, 404);
});

// Live reload depends on the file watcher (chokidar), the dependency most changed by updates.
function nextMessage(ws, timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('no live-reload message')), timeoutMs);
    ws.on('message', function onMessage(e) {
      if (e.data === 'connected') return;
      clearTimeout(timer);
      ws.removeListener('message', onMessage);
      resolve(e.data);
    });
  });
}

test('live reload: an HTML change sends "reload", a CSS change sends "refreshcss"', async () => {
  const ws = new WebSocket.Client(origin.replace('http', 'ws') + '/ws');
  await once(ws, 'open');
  try {
    let msg = nextMessage(ws);
    fs.writeFileSync(path.join(site, 'live-reload-check.html'), '<p>changed</p>');
    assert.equal(await msg, 'reload');

    msg = nextMessage(ws);
    fs.writeFileSync(path.join(site, 'live-reload-check.css'), 'p { color: red; }');
    assert.equal(await msg, 'refreshcss');
  } finally {
    ws.close();
  }
});

test('--htpasswd still loads http-auth and requires a login', async () => {
  stop();
  const htpasswd = path.join(site, 'htpasswd-check');
  // A valid Apache {SHA} entry; the test only checks that unauthenticated requests are refused.
  fs.writeFileSync(htpasswd, 'user:{SHA}W6ph5Mm5Pz8GgiULbPgzG37mj9g=\n');
  origin = await start({ htpasswd });
  const res = await fetch(`${origin}/index.html`);
  await res.arrayBuffer();
  assert.equal(res.status, 401);
});
