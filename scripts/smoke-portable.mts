import { chromium } from 'playwright-core';
import type { Page } from 'playwright-core';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import type { AddressInfo } from 'node:net';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { subjects, termById } from '../src/data/terms.ts';
import { storageKey } from '../src/storage.ts';
import type { StudyScope } from '../src/data/terms.ts';

const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };
const executable = path.resolve(process.argv[2] || `release/NeuroTerms-${version}-Windows.exe`);
const profile = path.resolve(`.cache/portable-test-${Date.now()}`);
async function launch() {
  const server = createServer(); server.listen(0, '127.0.0.1');
  await once(server, 'listening'); const port = (server.address() as AddressInfo).port;
  await new Promise<void>(resolve => server.close(() => resolve()));
  const child = spawn(executable, [`--remote-debugging-port=${port}`, `--user-data-dir=${profile}`], {
    windowsHide: true, stdio: 'ignore',
    env: Object.fromEntries(Object.entries(process.env).filter((entry): entry is [string, string] => entry[0] !== 'ELECTRON_RUN_AS_NODE' && entry[1] !== undefined)),
  });
  let launchError: Error | undefined;
  child.on('error', error => { launchError = error; });
  const exited = new Promise<void>(resolve => child.once('exit', () => resolve()));
  let browser;
  for (const deadline = Date.now() + 55000; Date.now() < deadline;) {
    if (launchError) throw launchError;
    if (child.exitCode !== null) throw Error(`Portable launcher exited with ${child.exitCode}`);
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/version`, { signal: AbortSignal.timeout(700) });
      const endpoint = await response.json() as { webSocketDebuggerUrl: string };
      browser = await chromium.connectOverCDP(endpoint.webSocketDebuggerUrl); break;
    } catch { await delay(200); }
  }
  if (!browser) { child.kill(); throw Error('Portable app did not open within 55 seconds.'); }
  const connected = browser;
  const context = connected.contexts()[0];
  const page = context.pages()[0] || await context.waitForEvent('page');
  page.setDefaultTimeout(15000);
  await page.locator('h1').waitFor();
  return { page, async close() {
    await page.evaluate(() => window.close()).catch(() => {});
    await connected.close().catch(() => {});
    await Promise.race([exited, delay(8000)]);
    if (child.exitCode === null) child.kill();
  } };
}
const rowIds = (page: Page) => page.locator('.term-row').evaluateAll(rows => rows.map(row => (row as HTMLElement).dataset.termId!));
const count = (page: Page, expected: number) => page.waitForFunction(n => document.querySelectorAll('.term-row').length === n, expected);
let app: Awaited<ReturnType<typeof launch>> | undefined;
try {
  app = await launch(); let page = app.page;
  await count(page, 200);
  assert.equal(await page.locator('.version').innerText(), `v${version}`);
  await page.locator('.primary-nav').getByRole('button', { name: 'Random 10', exact: true }).click();
  const batches = new Map<StudyScope, string[]>();
  for (const scope of ['all', ...subjects.map(item => item.id)] as StudyScope[]) {
    await page.getByLabel('Shuffle from').selectOption(scope); await count(page, 10);
    const ids = await rowIds(page);
    assert.equal(new Set(ids).size, 10);
    assert.ok(ids.every(id => scope === 'all' || termById.get(id)!.subject === scope));
    batches.set(scope, ids);
    await page.locator('.term-link').first().click(); await page.locator('.definition-card').waitFor();
    await page.getByRole('button', { name: 'Save term', exact: true }).click();
    await page.getByRole('link', { name: 'Back to random 10', exact: true }).click(); await count(page, 10);
  }
  const before = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!), storageKey);
  await app.close(); app = undefined;
  console.log('Portable Windows executable launched and closed successfully.');
  app = await launch(); page = app.page;
  await page.locator('.primary-nav').getByRole('button', { name: 'Saved terms', exact: true }).click(); await count(page, 5);
  assert.equal(await page.locator('.term-row.is-opened').count(), 5);
  await page.locator('.primary-nav').getByRole('button', { name: 'Random 10', exact: true }).click();
  for (const scope of ['all', ...subjects.map(item => item.id)] as StudyScope[]) {
    await page.getByLabel('Shuffle from').selectOption(scope); await count(page, 10);
    assert.deepEqual(await rowIds(page), batches.get(scope));
    await page.locator(`.term-row.is-opened[data-term-id="${batches.get(scope)![0]}"]`).waitFor();
  }
  await page.getByRole('button', { name: 'Shuffle 10 terms', exact: true }).click(); await count(page, 10);
  assert.ok((await rowIds(page)).every(id => !before.visited.includes(id)));
  const shuffled = await rowIds(page);
  await page.getByRole('button', { name: 'Reset clicked terms', exact: true }).click();
  assert.deepEqual(await rowIds(page), shuffled);
  await app.close(); app = undefined;
  app = await launch(); page = app.page;
  await page.locator('.primary-nav').getByRole('button', { name: 'Random 10', exact: true }).click();
  await page.getByLabel('Shuffle from').selectOption('cognitive'); await count(page, 10);
  assert.deepEqual(await rowIds(page), shuffled);
  const reset = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!), storageKey);
  assert.deepEqual(reset.visited, []);
  assert.deepEqual(reset.saved, before.saved);
  assert.deepEqual(reset.recent, before.recent);
  assert.equal(await page.locator('.term-row.is-opened').count(), 0);
  console.log(`PASS: actual v${version} portable executable, all five shuffle selections, separate definitions, colored opened terms, bookmarks, identical batch order across complete restarts, opened-term exclusion and reset surviving another restart.`);
} finally { await app?.close(); }
