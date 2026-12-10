import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

test('service worker precache bypasses the HTTP cache (fresh files on update)', async () => {
  const code = await readFile(new URL('../sw.js', import.meta.url), 'utf8');
  const listeners = {};
  let added = null;
  const self = { location: { href: 'https://x/app/sw.js' }, addEventListener: (t, fn) => { listeners[t] = fn; }, skipWaiting: () => {} };
  const caches = { open: async () => ({ addAll: async (reqs) => { added = reqs; } }) };
  vm.runInNewContext(code, { self, caches, Request, URL });
  let done;
  listeners.install({ waitUntil: (p) => { done = p; } });
  await done;
  assert.ok(added.length > 5);
  for (const r of added) {
    assert.ok(r instanceof Request, 'precache entries must be Request objects');
    assert.equal(r.cache, 'reload');
  }
});
