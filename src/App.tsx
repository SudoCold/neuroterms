import { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, ArrowDownAZ, ArrowLeft, ArrowRight, ArrowUpRight, Bookmark, BookOpen, Brain, Check, ChevronRight, Clock3, GraduationCap, Lightbulb, Microscope, RotateCcw, Search, Shuffle, Sparkles, Sprout, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { dailyTerm, filterTerms, subjectById, subjects, termById, terms } from './data/terms.ts';
import type { SortOrder, SubjectId, Term } from './data/terms.ts';
import { readState, writeState } from './storage.ts';
import { randomTermIds } from './learning.ts';
import { version } from '../package.json';

type View = 'library' | 'saved' | 'recent' | 'random';
const labels: Record<View, string> = { library: 'All terms', saved: 'Saved terms', recent: 'Recently viewed', random: 'Random 10' };
const icons: Record<SubjectId, LucideIcon> = { introduction: Sprout, anatomy: Brain, physiology: Activity, cognitive: Lightbulb };
const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const isView = (value: string): value is View => Object.hasOwn(labels, value);

function useRoute(): string {
  const [route, setRoute] = useState(() => location.hash.slice(1) || '/library');
  useEffect(() => {
    const update = () => setRoute(location.hash.slice(1) || '/library');
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);
  return route;
}

function BrainArt() {
  return <svg className="brain-art" viewBox="0 0 340 240" fill="none" aria-hidden="true">
    <defs><pattern id="grid" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="#bed2c2" /></pattern></defs>
    <rect x="5" y="5" width="330" height="230" rx="28" fill="url(#grid)" />
    <circle cx="173" cy="118" r="96" fill="#e8eee0" stroke="#cbd9c3" />
    <circle cx="173" cy="118" r="77" stroke="#c6d6c0" strokeDasharray="3 6" />
    <g stroke="#33715b" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M170 62c-20-23-48-6-44 14-26-6-40 23-24 42-22 20-3 47 17 46-1 25 34 37 51 12V62Z" fill="#f9fbf4" />
      <path d="M177 62c20-23 48-6 44 14 26-6 40 23 24 42 22 20 3 47-17 46 1 25-34 37-51 12V62Z" fill="#f9fbf4" />
      <path d="m126 76 19 15-15 25 20 18-11 27M102 118l28-2M119 164l20-3 14 11M221 76l-19 15 15 25-20 18 11 27M245 118l-28-2M228 164l-20-3-14 11M170 113l-19-7M177 113l19-7" />
    </g>
    {[[145,91],[130,116],[150,134],[202,91],[217,116],[197,134]].map(([cx,cy],i) => <circle key={i} cx={cx} cy={cy} r="4.5" fill={i%2 ? '#d4e6aa' : '#33715b'} stroke="#33715b" strokeWidth="1.5" />)}
    <rect x="218" y="174" width="94" height="30" rx="15" fill="#fff" stroke="#d7e1ce" />
    <circle cx="233" cy="189" r="3.5" fill="#33715b" /><text x="244" y="193" fill="#39634d" fontSize="10" fontFamily="Segoe UI, sans-serif" letterSpacing="1">STAY CURIOUS</text>
    <path d="M58 70h26M71 57v26M282 128h16M290 120v16" stroke="#93b58d" strokeWidth="1.5" />
  </svg>;
}

function SubjectBadge({ subject }: { subject: SubjectId }) {
  const item = subjectById.get(subject)!;
  return <span className={`subject-badge ${item.color}`}><span className="badge-dot" />{item.name}</span>;
}

export default function App() {
  const route = useRoute();
  const [path, queryString = ''] = route.split('?');
  const params = new URLSearchParams(queryString);
  const detail = path.startsWith('/term/');
  const term = detail ? termById.get(path.slice(6)) : undefined;
  const from = params.get('from') || '/library';
  const origin = /^\/(library|saved|recent|random)(\?|$)/.test(from) ? from : '/library';
  const listRoute = detail ? origin : route;
  const [listPath, listQuery = ''] = listRoute.split('?');
  const viewName = listPath.slice(1);
  const view: View = isView(viewName) ? viewName : 'library';
  const subjectParam = new URLSearchParams(listQuery).get('subject');
  const subject: SubjectId | 'all' = subjectById.has(subjectParam as SubjectId) ? subjectParam as SubjectId : 'all';
  const selectedSubject = subject === 'all' ? undefined : subjectById.get(subject);
  const [state, setState] = useState(readState);
  const [query, setQuery] = useState('');
  const [letter, setLetter] = useState('All');
  const [sort, setSort] = useState<SortOrder>('az');
  const [storageFailed, setStorageFailed] = useState(false);
  const [notice, setNotice] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const pendingSearch = useRef(false);
  const visited = useMemo(() => new Set(state.visited), [state.visited]);
  const saved = useMemo(() => new Set(state.saved), [state.saved]);
  const batch = state.batches[subject] || [];
  const batchOpened = batch.filter(id => visited.has(id)).length;
  const remaining = terms.filter(item => (subject === 'all' || item.subject === subject) && !visited.has(item.id)).length;
  const featured = dailyTerm();
  const termHref = (id: string) => `#/term/${id}?from=${encodeURIComponent(listRoute)}`;

  useEffect(() => { setStorageFailed(!writeState(state)); }, [state]);
  useEffect(() => {
    if (!term) return;
    setState(previous => ({ ...previous,
      visited: previous.visited.includes(term.id) ? previous.visited : [...previous.visited, term.id],
      recent: [term.id, ...previous.recent.filter(id => id !== term.id)].slice(0, 50),
    }));
  }, [term?.id]);
  useEffect(() => {
    if (view === 'random' && state.batches[subject] === null) setState(previous => ({ ...previous, batches: { ...previous.batches, [subject]: randomTermIds(previous.visited, subject) } }));
  }, [view, subject, state.batches]);
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
    if (pendingSearch.current && !detail) { searchRef.current?.focus(); pendingSearch.current = false; }
    else headingRef.current?.focus({ preventScroll: true });
  }, [route]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (detail || view === 'random') { pendingSearch.current = true; location.hash = '/library'; }
        else searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [detail, view]);
  useEffect(() => { if (notice) { const timer = setTimeout(() => setNotice(''), 3500); return () => clearTimeout(timer); } }, [notice]);

  function navigate(next: View, nextSubject: SubjectId | 'all' = 'all') {
    setQuery(''); setLetter('All'); setSort(next === 'recent' ? 'recent' : 'az');
    location.hash = `/${next}${nextSubject === 'all' ? '' : `?subject=${nextSubject}`}`;
    mainRef.current?.scrollTo({ top: 0 });
  }
  function toggleSaved(id: string) {
    setState(previous => ({ ...previous, saved: previous.saved.includes(id) ? previous.saved.filter(item => item !== id) : [...previous.saved, id] }));
  }
  function shuffle() {
    setState(previous => ({ ...previous, batches: { ...previous.batches, [subject]: randomTermIds(previous.visited, subject) } }));
  }
  function resetVisited() {
    setState(previous => ({ ...previous, visited: [] }));
    setNotice('Clicked terms reset. You have a fresh start.');
  }
  function surprise() {
    const pool = terms.filter(item => item.id !== term?.id);
    const unopened = pool.filter(item => !visited.has(item.id));
    const choices = unopened.length ? unopened : pool;
    location.hash = termHref(choices[Math.floor(Math.random() * choices.length)].id);
  }
  const scopeIds = view === 'saved' ? state.saved : view === 'recent' ? state.recent : null;
  const filtered = view === 'random' ? batch.map(id => termById.get(id)!).filter(Boolean)
    : filterTerms({ query, subject, letter, ids: scopeIds, sort });
  const availableLetters = new Set(filterTerms({ query, subject, ids: scopeIds }).map(item => item.name[0]));
  const related = term ? terms.filter(item => item.subject === term.subject && item.id !== term.id).sort((a,b) => Number(visited.has(a.id)) - Number(visited.has(b.id))).slice(0, 3) : [];
  const groups: { label: string; items: Term[] }[] = [];
  for (const item of filtered) {
    const label = view === 'random' ? 'YOUR STUDY SET' : view === 'recent' && sort === 'recent' ? 'LATEST VISITS' : item.name[0];
    if (groups.at(-1)?.label !== label) groups.push({ label, items: [] });
    groups.at(-1)!.items.push(item);
  }
  const title = view === 'saved' ? ['Good ideas.', 'Keep them close.'] : view === 'recent' ? ['A familiar idea.', 'A fresh connection.'] : view === 'random' ? ['A little shuffle.', 'Ten new connections.'] : selectedSubject ? [selectedSubject.name, selectedSubject.short + '.'] : ['Understand the brain.', 'One term at a time.'];
  const subtitle = view === 'saved' ? 'Your own collection of concepts worth coming back to.' : view === 'recent' ? 'Pick up where your curiosity left off. Your last 50 definitions live here.' : view === 'random' ? 'A small study session, chosen from terms you haven’t opened yet.' : selectedSubject ? selectedSubject.description : '200 essential neuroscience terms. Four subjects. Simple explanations that make things click.';

  function renderTermRow(item: Term, index: number) {
    return <div key={item.id} className={`term-row ${visited.has(item.id) ? 'is-opened' : ''}`} data-term-id={item.id}>
      <a className="term-link" href={termHref(item.id)}>
        <span className={`term-symbol ${subjectById.get(item.subject)!.color}`}>{visited.has(item.id) ? <Check size={16} /> : view === 'random' ? String(index + 1).padStart(2, '0') : <span className="term-dot" />}</span>
        <span className="term-copy"><span className="term-name">{item.name}</span><span className="term-meta">{item.abbreviation && <span className="abbreviation">{item.abbreviation}<span className="meta-separator">·</span></span>}{subjectById.get(item.subject)!.name}</span></span>
        {visited.has(item.id) && <span className="opened-label">Opened</span>}
        <ChevronRight className="row-chevron" size={16} />
      </a>
      <button className={`bookmark-button ${saved.has(item.id) ? 'is-saved' : ''}`} aria-label={`${saved.has(item.id) ? 'Unsave' : 'Save'} ${item.name}`} aria-pressed={saved.has(item.id)} onClick={() => toggleSaved(item.id)}><Bookmark size={17} fill={saved.has(item.id) ? 'currentColor' : 'none'} /></button>
    </div>;
  }

  return <div className="app-shell">
    <a className="skip-link" href="#main" onClick={event => { event.preventDefault(); mainRef.current?.focus(); }}>Skip to content</a>
    <aside className="sidebar" aria-label="Main navigation">
      <a className="brand" href="#/library" onClick={event => { event.preventDefault(); navigate('library'); }}><span className="brand-icon"><Brain size={25} strokeWidth={1.6} /></span><span>NeuroTerms<span className="brand-period">.</span></span></a>
      <p className="brand-tagline">A field guide to your mind.</p>
      <div className="nav-label">YOUR LIBRARY</div>
      <nav className="primary-nav">{([[ 'library', BookOpen ], ['saved', Bookmark], ['recent', Clock3], ['random', Shuffle]] as const).map(([name, Icon]) => <button key={name} className={`nav-item ${view === name && (name !== 'library' || subject === 'all') ? 'active' : ''}`} aria-label={labels[name]} aria-current={view === name && !detail && (name !== 'library' || subject === 'all') ? 'page' : undefined} onClick={() => navigate(name, name === 'random' ? subject : 'all')}><Icon size={18} /><span>{labels[name]}</span>{name === 'library' ? <span className="nav-count">200</span> : name === 'saved' && saved.size > 0 ? <span className="nav-count">{saved.size}</span> : name === 'random' ? <span className="nav-count">10</span> : null}</button>)}</nav>
      <div className="nav-label subjects-label">EXPLORE BY SUBJECT</div>
      <nav className="subject-nav" aria-label="Subjects">{subjects.map(item => {
        const Icon = icons[item.id];
        return <button key={item.id} className={`subject-item ${item.color} ${subject === item.id && view === 'library' ? 'selected' : ''}`} aria-pressed={subject === item.id && view === 'library'} onClick={() => navigate('library', item.id)}><span className="subject-icon"><Icon size={17} /></span><span>{item.name}</span><span className="subject-count">50</span></button>;
      })}</nav>
      <div className="sidebar-bottom">
        <div className="progress-card"><div className="progress-title"><span className="progress-icon"><Sprout size={17} /></span>Your growing knowledge</div><div className="progress-numbers"><strong>{visited.size}<span> / 200</span></strong><span>{Math.round(visited.size / 2)}%</span></div><progress aria-label="Overall glossary progress" value={visited.size} max={200} /><p>One small idea. A new connection.</p></div>
        <div className="offline-status"><span className="status-dot" />Available offline<span className="version">v{version}</span></div>
      </div>
    </aside>
    <div className="workspace">
      <header className="topbar"><div className="breadcrumb"><GraduationCap size={17} /><span>Your learning space</span><ChevronRight size={13} /><strong>{detail ? 'Term definition' : labels[view]}</strong></div><div className="topbar-right"><span className="offline-pill"><span className="status-dot" />ALL SET TO EXPLORE</span><span className="topbar-mark"><Brain size={18} /></span></div></header>
      <main id="main" ref={mainRef} tabIndex={-1}>
        <div className={`content ${detail ? 'detail-content' : ''}`}>
          {storageFailed && <div className="storage-warning" role="alert">Your progress could not be saved on this device. You can keep studying in this session.</div>}
          {detail ? term ? <>
            <a className="back-link" href={`#${origin}`}><ArrowLeft size={16} />Back to {labels[view].toLowerCase()}</a>
            <div className="detail-eyebrow"><SubjectBadge subject={term.subject} /><span>A LITTLE UNDERSTANDING GOES A LONG WAY</span></div>
            <div className="detail-title"><div><h1 ref={headingRef} tabIndex={-1}>{term.name}<span className="title-period">.</span></h1>{term.abbreviation && <p className="also-known">Also known as <strong>{term.abbreviation}</strong></p>}</div><button className={`secondary-button save-detail ${saved.has(term.id) ? 'is-saved' : ''}`} onClick={() => toggleSaved(term.id)} aria-pressed={saved.has(term.id)}>{saved.has(term.id) ? <Check size={16} /> : <Bookmark size={16} />}{saved.has(term.id) ? 'Saved' : 'Save term'}</button></div>
            <article className="definition-card"><div className="eyebrow"><BookOpen size={15} />LET’S MAKE IT SIMPLE</div><p>{term.definition}</p><div className="definition-footer"><span><Check size={14} />Definition opened</span><span>A new connection, made.</span></div></article>
            <section className="related-section"><div className="section-heading"><h2>Connect the dots</h2><span>A few related ideas</span></div><div className="related-grid">{related.map(item => <a className={`related-card ${visited.has(item.id) ? 'is-opened' : ''}`} key={item.id} href={termHref(item.id)}><SubjectBadge subject={item.subject} /><h3>{item.name}</h3><div><span>{visited.has(item.id) ? 'Opened' : 'Explore term'}</span>{visited.has(item.id) ? <Check size={17} /> : <ArrowUpRight size={17} />}</div></a>)}</div></section>
            <div className="detail-bottom"><span>Curiosity looks good on you.</span><button className="text-button" onClick={surprise}><Shuffle size={16} />Discover another term</button></div>
          </> : <div className="empty-state"><Brain size={34} /><h1 ref={headingRef} tabIndex={-1}>That term isn’t here.</h1><p>There are plenty of other ideas to explore.</p><button className="primary-button" onClick={() => navigate('library')}>Back to the glossary<ArrowRight size={16} /></button></div> : <>
            <section className={`hero ${selectedSubject ? 'subject-hero' : ''}`}><div className="hero-copy"><div className="eyebrow"><span className="tiny-line" />SMALL IDEAS. NEW CONNECTIONS.</div><h1 ref={headingRef} tabIndex={-1}>{title[0]}<br /><em>{title[1]}</em></h1><p>{subtitle}</p><div className="hero-meta"><span><BookOpen size={13} />{selectedSubject ? '50' : '200'} clear definitions</span><span className="meta-dot" /><span>Made for curious minds</span></div></div><BrainArt /></section>
            {view === 'library' && subject === 'all' && <section className="subject-cards" aria-label="Choose a subject">{subjects.map((item, i) => { const Icon = icons[item.id]; return <button key={item.id} className={`subject-card ${item.color}`} onClick={() => navigate('library', item.id)}><div><span className="subject-card-icon"><Icon size={20} strokeWidth={1.6} /></span><span className="card-number">0{i+1}</span></div><h2>{item.name}</h2><div className="subject-card-footer"><span>50 terms <span>· {item.short}</span></span><ArrowUpRight size={16} /></div></button>; })}</section>}
            {view === 'library' && <a className={`daily-card ${visited.has(featured.id) ? 'is-opened' : ''}`} href={termHref(featured.id)}><span className="daily-icon"><Sparkles size={21} strokeWidth={1.5} /></span><div><span className="eyebrow">A LITTLE SOMETHING FOR TODAY</span><span className="daily-title">{featured.name}<span className="daily-subtitle">A new idea to get you thinking.</span></span></div><span className="daily-cta">{visited.has(featured.id) ? 'Opened' : 'Take a look'}<ArrowRight size={17} /></span></a>}
            <section className="glossary" aria-label="Glossary">
              <div className="section-heading glossary-heading"><div><h2>{view === 'library' ? selectedSubject ? 'Explore this subject' : 'Explore the glossary' : view === 'random' ? 'Your random ten' : labels[view]}</h2><span className="total-badge">{view === 'random' ? batch.length : view === 'saved' ? saved.size : view === 'recent' ? state.recent.length : selectedSubject ? 50 : 200} terms</span></div>{view === 'random' ? <button className="primary-button shuffle-ten" onClick={shuffle} disabled={!remaining}><Shuffle size={16} />Shuffle 10 terms</button> : <label className="sort-control"><ArrowDownAZ size={16} /><span className="sr-only">Sort terms</span><select aria-label="Sort terms" value={sort} onChange={event => setSort(event.target.value as SortOrder)}>{view === 'recent' && <option value="recent">Most recent</option>}<option value="az">A to Z</option><option value="za">Z to A</option></select></label>}</div>
              <div className="learning-toolbar"><span className="learning-count" role="status"><span className="opened-key"><Check size={12} /></span><strong>{visited.size}</strong> of 200 terms opened<span className="toolbar-hint">Your progress is saved automatically</span></span><button className="reset-button" onClick={resetVisited} disabled={!visited.size}><RotateCcw size={14} />Reset clicked terms</button></div>
              {view === 'random' ? <><div className="shuffle-subjects"><label htmlFor="shuffle-subject">Shuffle from</label><select id="shuffle-subject" value={subject} onChange={event => { location.hash = '/random' + (event.target.value === 'all' ? '' : '?subject=' + event.target.value); }}><option value="all">All subjects</option>{subjects.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select><span>Only unopened terms from your chosen subject.</span></div><div className="random-session"><div className="random-session-icon"><Shuffle size={25} strokeWidth={1.5} /></div><div><span className="eyebrow">A SMALL SESSION. A LITTLE PROGRESS.</span><h3>{batch.length ? `${batchOpened} of ${batch.length} opened` : 'Every term explored. Nicely done.'}</h3><p>{remaining ? `${remaining} unopened terms remain${selectedSubject ? ' in ' + selectedSubject.name : ''}. Shuffle skips the terms you’ve opened.` : 'You’ve opened every term in this selection. Reset clicked terms to start again.'}</p><span className="session-hint">Your set stays the same until you shuffle, even after you close the app.</span></div><progress aria-label="Random ten progress" value={batchOpened} max={batch.length || 1} /></div></> : <>
                <div className="filter-row"><label className="search-field"><Search size={18} /><span className="sr-only">Search terms</span><input ref={searchRef} type="search" aria-label="Search terms" placeholder="Find a term or abbreviation…" value={query} onChange={event => { setQuery(event.target.value); setLetter('All'); }} />{query ? <button aria-label="Clear search" onClick={() => { setQuery(''); searchRef.current?.focus(); }}><X size={15} /></button> : <kbd>Ctrl K</kbd>}</label><label className="subject-select"><span className="sr-only">Filter by subject</span><select aria-label="Filter by subject" value={subject} onChange={event => { setLetter('All'); location.hash = `/${view}${event.target.value === 'all' ? '' : `?subject=${event.target.value}`}`; }}><option value="all">All subjects</option>{subjects.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label></div>
                <div className="alphabet" role="group" aria-label="Filter by first letter">{['All', ...letters].map(item => <button key={item} className={letter === item ? 'selected' : ''} aria-pressed={letter === item} disabled={item !== 'All' && !availableLetters.has(item)} onClick={() => setLetter(item)}>{item}</button>)}</div>
                <div className="results-label"><span>{query || letter !== 'All' ? `${filtered.length} matching ${filtered.length === 1 ? 'term' : 'terms'}` : selectedSubject ? selectedSubject.name : view === 'saved' ? 'YOUR PERSONAL COLLECTION' : view === 'recent' ? 'YOUR LEARNING TRAIL' : 'THE WHOLE PICTURE'}</span><span><span className="unopened-key" />Unopened<span className="opened-key"><Check size={10} /></span>Opened</span></div>
              </>}
              {filtered.length ? <div className="term-groups">{groups.map(group => <section className="term-group" key={group.label}><h3 className="letter-heading">{group.label}<span /></h3><div className="term-grid">{group.items.map((item, index) => renderTermRow(item, index))}</div></section>)}</div> : view !== 'random' ? <div className="empty-state"><BookOpen size={30} /><h3>{view === 'saved' && !saved.size ? 'Keep a good idea close.' : view === 'recent' && !state.recent.length ? 'Your next connection starts here.' : 'No terms found.'}</h3><p>{view === 'saved' && !saved.size ? 'Click the bookmark beside a term to save it here.' : view === 'recent' && !state.recent.length ? 'Open a term and it will appear in your recent history.' : 'Try another search, letter, or subject.'}</p><button className="secondary-button" onClick={() => { if (view === 'saved' && !saved.size || view === 'recent' && !state.recent.length) navigate('library'); else { setQuery(''); setLetter('All'); location.hash = `/${view}`; } }}>{scopeIds?.length === 0 ? 'Explore all terms' : 'Reset filters'}<ArrowRight size={15} /></button></div> : null}
            </section>
            <footer className="page-footer"><span><Microscope size={14} />A little learning, every day.</span><button onClick={surprise}>Discover a term<ArrowUpRight size={14} /></button></footer>
          </>}
        </div>
      </main>
    </div>
    {notice && <div className="toast" role="status"><Check size={17} />{notice}<button aria-label="Dismiss notification" onClick={() => setNotice('')}><X size={16} /></button></div>}
  </div>;
}
