import test from 'node:test';
import assert from 'node:assert/strict';
import { dailyTerm, filterTerms, subjects, termById, terms } from '../src/data/terms.ts';
import { randomTermIds } from '../src/learning.ts';
import { cleanIds, emptyState, parseState, scopes, storageKey, writeState, readState } from '../src/storage.ts';

test('200 unique terms, exactly 50 per requested subject, all with two short sentences', () => {
  assert.equal(terms.length, 200);
  assert.equal(new Set(terms.map(t => t.id)).size, 200);
  assert.equal(new Set(terms.map(t => t.name.toLowerCase())).size, 200);
  assert.deepEqual(subjects.map(s => s.name), ['Introduction to Neuroscience', 'Neuroanatomy', 'Neurophysiology', 'Cognitive Neuroscience']);
  for (const subject of subjects) assert.equal(terms.filter(t => t.subject === subject.id).length, 50);
  for (const term of terms) {
    assert.match(term.id, /^[a-z0-9-]+$/);
    assert.ok(term.definition.length > 80, term.name);
    assert.ok(term.definition.split(/\s+/).length <= 65, term.name);
    assert.equal(term.definition.match(/[.!?](?:\s|$)/g)?.length, 2, term.name);
  }
});

test('each shuffle scope returns ten distinct eligible terms without mutating progress', () => {
  for (const subject of scopes) {
    const visited = terms.filter((_t, i) => i % 3 === 0).map(t => t.id);
    const copy = [...visited];
    for (let n = 0; n < 30; n++) {
      const result = randomTermIds(visited, subject);
      assert.equal(result.length, 10);
      assert.equal(new Set(result).size, 10);
      assert.ok(result.every(id => !visited.includes(id)));
      assert.ok(result.every(id => subject === 'all' || termById.get(id)!.subject === subject));
    }
    assert.deepEqual(visited, copy);
  }
});

test('shuffle gives the last remaining items and handles an exhausted subject', () => {
  for (const scope of scopes) {
    const pool = terms.filter(t => scope === 'all' || t.subject === scope);
    const remaining = pool.slice(-3).map(t => t.id);
    const visited = pool.slice(0, -3).map(t => t.id);
    assert.deepEqual(new Set(randomTermIds(visited, scope)), new Set(remaining));
    assert.deepEqual(randomTermIds(pool.map(t => t.id), scope), []);
  }
});

test('shuffle uses randomness and can reach every term', () => {
  assert.notDeepEqual(randomTermIds([], 'all', () => 0), randomTermIds([], 'all', () => .9999));
  const found = new Set<string>();
  for (let n = 0; n < 1000; n++) randomTermIds().forEach(id => found.add(id));
  assert.equal(found.size, terms.length);
});

test('search, subject, letter, saved, sort and recent filters combine correctly', () => {
  assert.equal(filterTerms({ query: '  action potential ' }).length, 1);
  assert.equal(filterTerms({ query: 'CSF' })[0].id, 'cerebrospinal-fluid');
  assert.equal(filterTerms({ query: 'cSf', subject: 'anatomy' })[0].id, 'cerebrospinal-fluid');
  assert.equal(filterTerms({ query: 'CSF', subject: 'cognitive' }).length, 0);
  assert.ok(filterTerms({ letter: 'S' }).every(t => t.name.startsWith('S')));
  assert.equal(filterTerms({ ids: [] }).length, 0);
  const ids = ['working-memory', 'action-potential', 'neuron'];
  assert.deepEqual(filterTerms({ ids, sort: 'recent' }).map(t => t.id), ids);
  assert.deepEqual(filterTerms({ sort: 'za' }).map(t => t.id), [...terms].reverse().map(t => t.id));
});

test('daily recommendation is stable within a local calendar day', () => {
  assert.equal(dailyTerm(new Date(2026, 11, 1, 0, 1)).id, dailyTerm(new Date(2026, 11, 1, 23, 59)).id);
  assert.notEqual(dailyTerm(new Date(2026, 11, 1)).id, dailyTerm(new Date(2026, 11, 2)).id);
});

test('broken and unexpected storage values recover safely', () => {
  for (const raw of [null, '', '{', 'null', '23', '[]', '"text"']) assert.deepEqual(parseState(raw), emptyState());
  assert.deepEqual(cleanIds(['neuron', 'neuron', 'unknown', 42, null]), ['neuron']);
  const parsed = parseState(JSON.stringify({ visited: ['neuron', null, 'neuron'], saved: 'oops', recent: terms.map(t => t.id), batches: { all: terms.map(t => t.id), anatomy: ['neuron', 'hippocampus', 'hippocampus'], cognitive: 'oops' } }));
  assert.deepEqual(parsed.visited, ['neuron']);
  assert.deepEqual(parsed.saved, []);
  assert.equal(parsed.recent.length, 50);
  assert.equal(parsed.batches.all?.length, 10);
  assert.deepEqual(parsed.batches.anatomy, ['hippocampus']);
  assert.equal(parsed.batches.cognitive, null);
});

test('all subject batches retain their order independently and reset can remain empty', () => {
  const state = emptyState();
  for (const scope of scopes) state.batches[scope] = randomTermIds([], scope);
  state.saved = ['neuron']; state.recent = ['neuron']; state.visited = [];
  assert.deepEqual(parseState(JSON.stringify(state)), state);
  assert.deepEqual(parseState(JSON.stringify(state)).visited, []);
});

test('storage failures do not crash study and writes report failure', () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  try {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem() { throw Error('blocked'); }, setItem() { throw Error('full'); } } });
    assert.deepEqual(readState(), emptyState());
    assert.equal(writeState(emptyState()), false);
    const values = new Map<string, string>();
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem(key: string) { return values.get(key) || null; }, setItem(key: string, value: string) { values.set(key, value); } } });
    const state = emptyState(); state.visited = ['neuron'];
    assert.equal(writeState(state), true);
    assert.equal(values.has(storageKey), true);
    assert.deepEqual(readState(), state);
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});
