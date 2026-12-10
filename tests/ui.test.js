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

test('only the simple fields are asked for', async () => {
  assert.equal(await page.locator('#snittPerDag').count(), 0);
  assert.equal(await page.locator('#leveransdagar').count(), 0);
});

test('empty form shows the empty text, no NaN', async () => {
  assert.ok((await text('#result')).includes(EMPTY));
  assert.doesNotMatch(await text('body'), /NaN|undefined|Infinity/);
});

test('half-filled form still shows the empty text', async () => {
  await fillForm(page, { forpSt: '8' });
  assert.ok((await text('#result')).includes(EMPTY));
  await fillForm(page, { forpSt: '8,', hyllstorlek: '18', faces: '3' });
  assert.ok((await text('#result')).includes(EMPTY));
});

test('nuggets → Mpl 10, Mpl left when the delivery comes, shelf exactly full', async () => {
  await fillForm(page, NUGGETS);
  assert.equal((await text('#recMpl')).trim(), '10');
  const lines = await text('#recLines');
  assert.ok(lines.includes('Kvar när leveransen kommer: 10'), lines);
  assert.ok(lines.includes('Beställer 1 förp (8 st)'), lines);
  assert.ok(lines.includes('Efter leverans: 18 av 18'), lines);
  assert.equal(await page.locator('#recRange').isVisible(), false);
});

test('several working Mpls are listed', async () => {
  await fillForm(page, { forpSt: '10', hyllstorlek: '30', faces: '3' });
  assert.equal((await text('#recMpl')).trim(), '10');
  assert.ok((await text('#recRange')).includes('Fungerar: Mpl 10, 20'));
});

test('current Mpl 6 shows what ends up above the shelf', async () => {
  await fillForm(page, { ...NUGGETS, nuvarandeMpl: '6' });
  assert.ok((await text('#recCompare')).includes('Nuvarande Mpl 6 → 4 st hamnar ovanför hyllan.'));
});

test('current Mpl below the faces is flagged', async () => {
  await fillForm(page, { ...NUGGETS, nuvarandeMpl: '2' });
  assert.ok((await text('#recCompare')).includes('Nuvarande Mpl 2 → alla faces har inte varor när leveransen kommer.'));
});

test('faces × djup fills in hyllstorlek', async () => {
  await page.check('#useFacesDepth');
  await fillForm(page, { forpSt: '8', faces: '3', djup: '6' });
  assert.equal(await page.inputValue('#hyllstorlek'), '18');
  assert.equal((await text('#recMpl')).trim(), '10');
});

test('shelf too small shows impossible and fixes', async () => {
  await fillForm(page, { forpSt: '8', hyllstorlek: '6', faces: '1' });
  const t = await text('#result');
  assert.ok(t.includes('Ingen Mpl undviker överlager med de här siffrorna.'), t);
  assert.ok(t.includes('Det skulle fungera med hyllstorlek 9.'), t);
  assert.ok(t.includes('Det skulle fungera med förp.st 5.'), t);
});

test('a bad field is named in the error', async () => {
  await fillForm(page, { ...NUGGETS, forpSt: '8,5' });
  const t = await text('#result');
  assert.ok(t.includes('Förp.St ska vara ett helt tal, 1 eller mer.'), t);
  assert.ok(!t.includes('Faces ska'), t);
});
