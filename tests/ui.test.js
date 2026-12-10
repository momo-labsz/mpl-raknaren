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
  assert.ok(lines.includes('Kvar före leverans: 6,4'), lines);
  assert.ok(lines.includes('Efter leverans: 14,4 av 18'), lines);
  assert.equal(await page.locator('#recRange').isVisible(), false);   // only one Mpl works
});

test('current Mpl 6 can overfill the shelf', async () => {
  await fillForm(page, { ...NUGGETS, nuvarandeMpl: '6' });
  assert.ok((await text('#recCompare')).includes('Nuvarande Mpl 6 → upp till 4 st kan hamna ovanför hyllan.'));
});

test('faces × djup fills in hyllstorlek', async () => {
  await page.check('#useFacesDepth');
  await fillForm(page, { snittPerDag: '1,8', leveransdagar: '2', forpSt: '8', faces: '3', djup: '6' });
  assert.equal(await page.inputValue('#hyllstorlek'), '18');
  assert.equal((await text('#recMpl')).trim(), '10');
});

test('shelf smaller than a pack shows impossible and a fix', async () => {
  await fillForm(page, { snittPerDag: '0', leveransdagar: '2', forpSt: '8', hyllstorlek: '6', faces: '1' });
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

test('several working Mpls are listed as a range', async () => {
  // shelf 30, pack 6, few faces: 18..24 all fit a full pack and leave enough
  await fillForm(page, { snittPerDag: '1', leveransdagar: '2', forpSt: '6', hyllstorlek: '30', faces: '2' });
  assert.ok((await text('#recRange')).includes('Fungerar: Mpl'));
});

test('Leveransdagar starts at 2', async () => {
  assert.equal(await page.inputValue('#leveransdagar'), '2');
});

test('shelf that will run completely empty says so plainly', async () => {
  await fillForm(page, { snittPerDag: '10', leveransdagar: '3', forpSt: '8', hyllstorlek: '18', faces: '3' });
  assert.ok((await text('#result')).includes('Hyllan blir tom innan leveransen kommer.'));
});

test('shelf that runs low but not empty keeps the milder warning', async () => {
  await fillForm(page, { snittPerDag: '3', leveransdagar: '3', forpSt: '8', hyllstorlek: '18', faces: '10' });
  assert.ok((await text('#result')).includes('Hyllan kan bli nästan tom innan leveransen kommer.'));
});
