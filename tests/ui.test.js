import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, startServer, fillForm, NUGGETS } from './helpers.js';

const EMPTY = 'Fyll i siffrorna ovan så räknar jag ut bästa Mpl.';
let server; let browser; let page;

before(async () => {
  server = await startServer();
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.stop(); });
beforeEach(async () => {
  page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(server.url);
});

const text = (sel) => page.locator(sel).innerText();

test('empty form shows the empty text, no NaN', async () => {
  const t = await text('#result');
  assert.ok(t.includes(EMPTY), t);
  assert.doesNotMatch(await text('body'), /NaN|undefined|Infinity/);
});

test('half-filled form still shows the empty text', async () => {
  await fillForm(page, { snittPerDag: '1,8' });
  assert.ok((await text('#result')).includes(EMPTY));
  assert.doesNotMatch(await text('body'), /NaN|undefined|Infinity/);
});

test('nuggets → Mpl 10 with the lines and range', async () => {
  await fillForm(page, NUGGETS);
  assert.equal((await text('#recMpl')).trim(), '10');
  const lines = await text('#recLines');
  assert.ok(lines.includes('Beställer 1 förp (8 st)'), lines);
  assert.ok(lines.includes('Kvar före leverans: 4,6'), lines);
  assert.ok(lines.includes('Efter leverans: 12,6 av 18'), lines);
  assert.ok((await text('#recRange')).includes('Fungerar: Mpl 10–15'));
});

test('current Mpl 6 gets the nearly-empty comparison', async () => {
  await fillForm(page, { ...NUGGETS, nuvarandeMpl: '6' });
  assert.ok((await text('#recCompare')).includes('Nuvarande Mpl 6 → hyllan nästan tom före leverans.'));
});

test('faces × djup fills in hyllstorlek', async () => {
  await page.check('#useFacesDepth');
  await fillForm(page, { snittPerDag: '1,8', tackdagar: '3', forpSt: '8', faces: '3', djup: '6' });
  assert.equal(await page.inputValue('#hyllstorlek'), '18');
  assert.equal((await text('#recMpl')).trim(), '10');
});

test('shelf smaller than a pack shows impossible and a fix', async () => {
  await fillForm(page, { snittPerDag: '0', tackdagar: '2', forpSt: '8', hyllstorlek: '6', faces: '1' });
  const t = await text('#result');
  assert.ok(t.includes('Ingen Mpl undviker överlager med de här siffrorna.'), t);
  assert.ok(t.includes('Det skulle fungera med hyllstorlek 9.'), t);
  assert.ok(t.includes('Det skulle fungera med förp.st 5.'), t);
});

test('typing "1," on the way to "1,8" keeps the empty text, no error', async () => {
  await fillForm(page, { ...NUGGETS, snittPerDag: '1,' });
  assert.ok((await text('#result')).includes(EMPTY));
});

test('a bad field is named in the error', async () => {
  await fillForm(page, { ...NUGGETS, snittPerDag: '-1' });
  const t = await text('#result');
  assert.ok(t.includes('Snitt/dag ska vara ett tal, t.ex. 1,8.'), t);
  assert.ok(!t.includes('Förp.St'), t);
  await fillForm(page, { ...NUGGETS, forpSt: '8,5' });
  assert.ok((await text('#result')).includes('Förp.St ska vara ett helt tal, 1 eller mer.'));
});
