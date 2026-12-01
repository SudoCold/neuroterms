import { terms } from './data/terms.ts';
import type { StudyScope } from './data/terms.ts';

/** Choose without replacement, excluding every definition already opened. */
export function randomTermIds(visitedIds: readonly string[] = [], subject: StudyScope = 'all', random: () => number = Math.random): string[] {
  const visited = new Set(visitedIds);
  const pool = terms.filter(term => !visited.has(term.id) && (subject === 'all' || term.subject === subject)).map(term => term.id);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 10);
}
