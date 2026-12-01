import { _electron as electron } from 'playwright-core';
import type { ElectronApplication, Page } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { subjects, terms, termById } from '../src/data/terms.ts';
import type { StudyScope } from '../src/data/terms.ts';
import { storageKey } from '../src/storage.ts';

const profile = path.resolve(`.cache/desktop-test-${Date.now()}`);
const executablePath = process.argv[2] ? path.resolve(process.argv[2]) : undefined;
await fs.mkdir('test-results', { recursive: true });
await fs.mkdir('docs/screenshots', { recursive: true });
let app: ElectronApplication | undefined;
const errors: string[] = [], requests: string[] = [];
async function launch(): Promise<Page> {
  app = await electron.launch({
    ...(executablePath ? { executablePath, args: [`--user-data-dir=${profile}`] } : { args: [process.cwd(), `--user-data-dir=${profile}`] }),
    env: Object.fromEntries(Object.entries(process.env).filter((entry): entry is [string, string] => entry[0] !== 'ELECTRON_RUN_AS_NODE' && entry[1] !== undefined)),
  });
  const page = await app.firstWindow();
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => { if (/^https?:/.test(request.url())) requests.push(request.url()); });
  page.setDefaultTimeout(12000);
  await page.locator('h1').waitFor();
  return page;
}
const rowIds = (page: Page) => page.locator('.term-row').evaluateAll(rows => rows.map(row => (row as HTMLElement).dataset.termId!));
const nav = (page: Page, name: string) => page.locator('.primary-nav').getByRole('button', { name, exact: true });
async function count(page: Page, value: number) { await page.waitForFunction(expected => document.querySelectorAll('.term-row').length === expected, value); }
async function snapshot(page: Page, name: string) { await page.screenshot({ path: `docs/screenshots/${name}.png` }); }
try {
  let page = await launch();
  await page.setViewportSize({ width: 1380, height: 940 });
  await page.reload(); await count(page, 200);
  assert.equal(await page.title(), 'NeuroTerms — Your field guide to the brain.');
  await snapshot(page, 'library');
  for (const [i, search, expected] of [[0, 'Neuron', 'Neuron'], [1, 'CSF', 'Cerebrospinal Fluid'], [2, 'action potential', 'Action Potential'], [3, 'working memory', 'Working Memory']] as const) {
    await page.locator('.subject-nav').getByRole('button', { name: new RegExp(subjects[i].name) }).click();
    await count(page, 50);
    assert.ok((await rowIds(page)).every(id => termById.get(id)!.subject === subjects[i].id));
    await page.getByRole('searchbox').fill(search);
    // Neuron also appears in sensory and motor neuron names.
    const target = page.locator(`.term-row[data-term-id="${terms.find(t => t.name === expected)!.id}"]`);
    await target.locator('.term-link').click();
    await page.getByRole('heading', { level: 1, name: expected + '.', exact: true }).waitFor();
    assert.ok((await page.locator('.definition-card > p').innerText()).length > 80);
    await page.getByRole('button', { name: 'Save term', exact: true }).click();
    await page.getByRole('link', { name: 'Back to all terms', exact: true }).click();
    await target.locator('.term-link').waitFor();
    assert.ok((await target.getAttribute('class'))!.includes('is-opened'));
  }
  await nav(page, 'Saved terms').click(); await count(page, 4);
  await page.reload(); await count(page, 4);
  assert.equal(await page.locator('.term-row.is-opened').count(), 4);
  await nav(page, 'Recently viewed').click(); await count(page, 4);
  await nav(page, 'All terms').click(); await count(page, 200);
  await page.getByRole('button', { name: 'S', exact: true }).click();
  assert.ok((await page.locator('.term-name').allTextContents()).every(name => name.startsWith('S')));
  await page.getByLabel('Sort terms').selectOption('za');
  const names = await page.locator('.term-name').allTextContents();
  assert.deepEqual(names, [...names].sort((a,b) => b.localeCompare(a)));
  await page.getByRole('searchbox').fill('a term that does not exist');
  await page.getByRole('heading', { name: 'No terms found.' }).waitFor();
  await page.getByRole('button', { name: 'Reset filters' }).click(); await count(page, 200);
  await page.keyboard.press('Control+k');
  assert.equal(await page.getByRole('searchbox').evaluate(el => document.activeElement === el), true);

  await nav(page, 'Random 10').click(); await count(page, 10);
  const batches = new Map<StudyScope, string[]>();
  const visitedBefore = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).visited as string[], storageKey);
  for (const scope of ['all', ...subjects.map(item => item.id)] as StudyScope[]) {
    await page.getByLabel('Shuffle from').selectOption(scope);
    await count(page, 10);
    await page.getByRole('button', { name: 'Shuffle 10 terms', exact: true }).click();
    const ids = await rowIds(page);
    assert.equal(ids.length, 10); assert.equal(new Set(ids).size, 10);
    assert.ok(ids.every(id => !visitedBefore.includes(id)));
    assert.ok(ids.every(id => scope === 'all' || termById.get(id)!.subject === scope));
    batches.set(scope, ids);
    await page.locator('.term-link').first().click();
    await page.locator('.definition-card').waitFor();
    if (scope === 'anatomy') await snapshot(page, 'definition');
    await page.getByRole('link', { name: 'Back to random 10', exact: true }).click();
    await count(page, 10);
    assert.deepEqual(await rowIds(page), ids);
    assert.equal(await page.locator('.term-row.is-opened').count() >= 1, true);
  }
  await page.getByLabel('Shuffle from').selectOption('anatomy'); await count(page, 10);
  assert.deepEqual(await rowIds(page), batches.get('anatomy'));
  await snapshot(page, 'random-ten');
  await page.reload(); await count(page, 10);
  assert.deepEqual(await rowIds(page), batches.get('anatomy'));
  await app!.close(); app = undefined;
  page = await launch();
  await nav(page, 'Random 10').click(); await count(page, 10);
  await page.getByLabel('Shuffle from').selectOption('anatomy'); await count(page, 10);
  assert.deepEqual(await rowIds(page), batches.get('anatomy'));
  await page.locator(`.term-row.is-opened[data-term-id="${batches.get('anatomy')![0]}"]`).waitFor();
  const state = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!), storageKey);
  await page.getByRole('button', { name: 'Shuffle 10 terms', exact: true }).click();
  assert.ok((await rowIds(page)).every(id => !state.visited.includes(id)));
  const retainedBatch = await rowIds(page);
  await page.getByRole('button', { name: 'Reset clicked terms', exact: true }).click();
  assert.deepEqual(await rowIds(page), retainedBatch);
  await page.reload(); await count(page, 10);
  const afterReset = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!), storageKey);
  assert.deepEqual(afterReset.visited, []);
  assert.deepEqual(afterReset.saved, state.saved);
  assert.deepEqual(afterReset.recent, state.recent);
  assert.equal(await page.locator('.term-row.is-opened').count(), 0);

  // Exhausted and nearly exhausted subject: no already-opened fillers.
  const anatomyIds = terms.filter(t => t.subject === 'anatomy').map(t => t.id);
  await page.evaluate(({ key, ids }) => { const state = JSON.parse(localStorage.getItem(key)!); state.visited = ids.slice(0, -3); state.batches.anatomy = null; localStorage.setItem(key, JSON.stringify(state)); }, { key: storageKey, ids: anatomyIds });
  await page.reload(); await count(page, 3);
  assert.deepEqual(new Set(await rowIds(page)), new Set(anatomyIds.slice(-3)));
  for (const id of anatomyIds.slice(-3)) {
    await page.locator(`.term-row[data-term-id="${id}"] .term-link`).click();
    await page.locator('.definition-card').waitFor();
    await page.getByRole('link', { name: 'Back to random 10', exact: true }).click(); await count(page, 3);
  }
  assert.equal(await page.getByRole('button', { name: 'Shuffle 10 terms', exact: true }).isDisabled(), true);
  await page.getByRole('button', { name: 'Reset clicked terms', exact: true }).click();
  await page.getByRole('button', { name: 'Shuffle 10 terms', exact: true }).click(); await count(page, 10);

  await nav(page, 'All terms').click(); await count(page, 200);
  for (const size of [{ width: 800, height: 650 }, { width: 375, height: 812 }, { width: 1024, height: 600 }]) {
    await page.setViewportSize(size);
    for (const item of subjects) {
      await page.getByLabel('Filter by subject', { exact: true }).selectOption(item.id); await count(page, 50);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    }
    await page.screenshot({ path: `test-results/layout-${size.width}.png` });
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.locator('.term-link').first().click(); await page.locator('.definition-card').waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await page.keyboard.press('Control+k');
  await page.getByRole('searchbox').waitFor();
  assert.equal(await page.getByRole('searchbox').evaluate(el => document.activeElement === el), true);
  const security = await app!.evaluate(({ BrowserWindow }) => {
    const contents = BrowserWindow.getAllWindows()[0].webContents as typeof BrowserWindow.prototype.webContents & { getLastWebPreferences(): { nodeIntegration: boolean; contextIsolation: boolean; sandbox: boolean } };
    const prefs = contents.getLastWebPreferences();
    return { nodeIntegration: prefs.nodeIntegration, contextIsolation: prefs.contextIsolation, sandbox: prefs.sandbox };
  });
  assert.deepEqual(security, { nodeIntegration: false, contextIsolation: true, sandbox: true });
  assert.deepEqual(errors, []); assert.deepEqual(requests, []);
  console.log('PASS: actual Electron window, all four subjects, simple definition pages, opened colors, search, bookmarks, history, keyboard navigation, five independent shuffle batches, full restart persistence, reset, final three terms, exhausted subject, responsive layouts, offline use and renderer security.');
} finally { await app?.close(); }
