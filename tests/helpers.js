// Shared browser-test setup: start the static server and a phone-sized page.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import net from 'node:net';

const require = createRequire(import.meta.url);
export const { chromium } = require('playwright');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function freePort() {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.listen(0, () => { const { port } = srv.address(); srv.close(() => resolve(port)); });
  });
}

export async function startServer() {
  const port = await freePort();
  const proc = spawn(process.execPath, [path.join(root, 'tools/serve.mjs'), String(port)], {
    cwd: root, stdio: ['ignore', 'pipe', 'inherit'],
  });
  await new Promise((resolve, reject) => {
    proc.on('exit', (code) => reject(new Error(`serve.mjs exited with ${code}`)));
    proc.stdout.on('data', (d) => { if (String(d).includes('listening')) resolve(); });
  });
  return { url: `http://localhost:${port}/`, stop: () => proc.kill() };
}

export async function fillForm(page, values) {
  for (const [id, value] of Object.entries(values)) {
    await page.fill(`#${id}`, String(value));
  }
}

export const NUGGETS = { snittPerDag: '1,8', leveransdagar: '2', forpSt: '8', hyllstorlek: '18', faces: '3' };
