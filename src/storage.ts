import { termById } from './data/terms.ts';
import type { StudyScope } from './data/terms.ts';

export interface StudyState { visited: string[]; saved: string[]; recent: string[]; batches: Record<StudyScope, string[] | null> }
export const storageKey = 'neuroterms:study:v1';
export const scopes: StudyScope[] = ['all', 'introduction', 'anatomy', 'physiology', 'cognitive'];
export const emptyState = (): StudyState => ({ visited: [], saved: [], recent: [], batches: { all: null, introduction: null, anatomy: null, physiology: null, cognitive: null } });

export function cleanIds(value: unknown): string[] {
  return Array.isArray(value) ? [...new Set(value.filter((id): id is string => typeof id === 'string' && termById.has(id)))] : [];
}

export function parseState(raw: string | null): StudyState {
  try {
    const value: unknown = JSON.parse(raw || 'null');
    if (!value || typeof value !== 'object' || Array.isArray(value)) return emptyState();
    const data = value as Record<string, unknown>;
    const batches = emptyState().batches;
    const rawBatches = data.batches && typeof data.batches === 'object' ? data.batches as Record<string, unknown> : {};
    for (const scope of scopes) {
      if (Array.isArray(rawBatches[scope])) batches[scope] = cleanIds(rawBatches[scope]).filter(id => scope === 'all' || termById.get(id)!.subject === scope).slice(0, 10);
    }
    return {
      visited: cleanIds(data.visited), saved: cleanIds(data.saved), recent: cleanIds(data.recent).slice(0, 50),
      batches,
    };
  } catch { return emptyState(); }
}

export function readState(): StudyState {
  try { return parseState(localStorage.getItem(storageKey)); }
  catch { return emptyState(); }
}

export function writeState(state: StudyState): boolean {
  try { localStorage.setItem(storageKey, JSON.stringify(state)); return true; }
  catch { return false; }
}
