import introduction from './introduction.ts';
import anatomy from './anatomy.ts';
import physiology from './physiology.ts';
import cognitive from './cognitive.ts';

export type SubjectId = 'introduction' | 'anatomy' | 'physiology' | 'cognitive';
export type StudyScope = SubjectId | 'all';
export interface Subject { id: SubjectId; name: string; short: string; description: string; color: string; source: string }
export interface Term { id: string; name: string; abbreviation: string; definition: string; subject: SubjectId }
export type SortOrder = 'az' | 'za' | 'recent';

export const subjects: Subject[] = [
  { id: 'introduction', name: 'Introduction to Neuroscience', short: 'The foundations', description: 'Meet the cells, signals, and ideas that make the nervous system work.', color: 'green', source: 'https://www.brainfacts.org/brain-basics/' },
  { id: 'anatomy', name: 'Neuroanatomy', short: 'The structures', description: 'Find your way around the brain, spinal cord, and their building blocks.', color: 'blue', source: 'https://www.nichd.nih.gov/health/topics/neuro/conditioninfo/parts' },
  { id: 'physiology', name: 'Neurophysiology', short: 'The signals', description: 'Discover how nerve cells send messages and change their connections.', color: 'orange', source: 'https://qbi.uq.edu.au/brain-basics/brain/brain-physiology/action-potentials-and-synapses' },
  { id: 'cognitive', name: 'Cognitive Neuroscience', short: 'The mind', description: 'Explore how the brain helps us pay attention, remember, and think.', color: 'purple', source: 'https://openstax.org/books/psychology-2e/pages/8-introduction' },
];

export const slugify = (value: string): string => value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const terms: Term[] = [introduction, anatomy, physiology, cognitive].flatMap((text, index) => text.trim().split('\n').map(line => {
  const [name, abbreviation, definition] = line.split('|');
  return { id: slugify(name), name, abbreviation, definition, subject: subjects[index].id };
})).sort((a, b) => a.name.localeCompare(b.name));
export const termById = new Map(terms.map(term => [term.id, term]));
export const subjectById = new Map(subjects.map(subject => [subject.id, subject]));

export interface TermFilter { query?: string; subject?: SubjectId | 'all'; letter?: string; ids?: string[] | null; sort?: SortOrder }
export function filterTerms({ query = '', subject = 'all', letter = 'All', ids = null, sort = 'az' }: TermFilter = {}): Term[] {
  const needles = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const allowed = ids === null ? null : new Set(ids);
  const result = terms.filter(term => (subject === 'all' || term.subject === subject)
    && (letter === 'All' || term.name[0].toUpperCase() === letter)
    && (!allowed || allowed.has(term.id))
    && needles.every(needle => `${term.name} ${term.abbreviation}`.toLowerCase().includes(needle)));
  if (sort === 'za') result.reverse();
  if (sort === 'recent' && ids) result.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  return result;
}

export function dailyTerm(date = new Date()) {
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  return terms[((day % terms.length) + terms.length) % terms.length];
}
