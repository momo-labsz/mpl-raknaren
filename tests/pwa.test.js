import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, fillForm, NUGGETS } from './helpers.js';

let server; let browser;
before(async () => { server = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser?.close(); server?.stop(); });

test('manifest describes an installable app', async () => {
  const res = await fetch(new URL('manifest.webmanifest', server.url));
  assert.equal(res.status, 200);
  const m = await res.json();
  assert.equal(m.name, 'Mpl-räknaren');
  assert.equal(m.display, 'standalone');
  assert.equal(m.start_url, './');
  const sizes = m.icons.map((i) => i.sizes);
  assert.ok(sizes.includes('192x192'));
  assert.ok(sizes.includes('512x512'));
  assert.ok(m.icons.some((i) => i.purpose === 'maskable'));
  for (const icon of m.icons) {
    const r = await fetch(new URL(icon.src, server.url));
    assert.equal(r.status, 200, icon.src);
  }
});

test('page links the manifest', async () => {
  const page = await browser.newPage();
  await page.goto(server.url);
  assert.equal(await page.getAttribute('link[rel="manifest"]', 'href'), 'manifest.webmanifest');
  await page.close();
});

test('works offline after the first visit', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto(server.url);
  const state = await page.evaluate(() => Promise.race([
    navigator.serviceWorker.ready.then(async (reg) => {
      const sw = reg.active;
      if (sw.state !== 'activated') {
        await new Promise((r) => sw.addEventListener('statechange', () => sw.state === 'activated' && r()));
      }
      return sw.state;
    }),
    new Promise((r) => setTimeout(() => r('no service worker'), 8000)),
  ]));
  assert.equal(state, 'activated');
  await context.setOffline(true);
  await page.reload();
  await fillForm(page, NUGGETS);
  assert.equal((await page.locator('#recMpl').innerText()).trim(), '10');
  await context.close();
});
