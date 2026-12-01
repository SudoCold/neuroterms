# NeuroTerms

A modern, offline Windows desktop glossary of **200 neuroscience terms**, with simple two-sentence explanations. Built with **TypeScript, React, Vite, and Electron**.

[**Download NeuroTerms 1.0.0 for Windows**](https://github.com/SudoCold/neuroterms/releases/download/v1.0.0/NeuroTerms-1.0.0-Windows.exe)

Download the executable and double-click it. The portable Windows x64 app includes everything it needs: no installer, account, Node.js, or internet connection is required to study. The first launch can take a moment while its runtime extracts. The executable is unsigned, so Windows may show its usual unknown-publisher prompt.

![The NeuroTerms library](docs/screenshots/library.png)

## Four subjects

- **Introduction to Neuroscience** — 50 terms about nerve cells, the nervous system, development, and research methods.
- **Neuroanatomy** — 50 terms about brain regions, the spinal cord, and supporting cells.
- **Neurophysiology** — 50 terms about nerve signals, chemical messengers, and changing connections.
- **Cognitive Neuroscience** — 50 terms about attention, memory, learning, language, and thinking.

Click a subject in the sidebar or a subject card to browse its terms. Search by term name or abbreviation, filter by first letter, and sort in either alphabetical direction. **Ctrl+K** focuses search.

## Clear, separate definition pages

Each term opens its own page with two short sentences in plain language. Everyday examples explain ideas such as working memory, attention, and reinforcement. Related terms help you explore further; the back link returns to your previous list and subject.

![A plain-language definition](docs/screenshots/definition.png)

## Shuffle by subject

Open **Random 10**, then choose **Shuffle from**:

- All subjects
- Introduction to Neuroscience
- Neuroanatomy
- Neurophysiology
- Cognitive Neuroscience

The first visit to a selection chooses up to ten distinct terms you have not opened. **Shuffle 10 terms** chooses another batch from that selection, excluding every term already opened anywhere in the app. Unopened terms may appear again on later shuffles until you actually open them.

Each of the five selections keeps its own batch and order. Opening a definition, returning, changing subjects, and closing and reopening the app preserve those batches. If only three unopened terms remain in a subject, its shuffle shows three. If the subject is complete, shuffle is disabled until you reset progress; other subjects remain available.

![Subject-specific Random 10 with an opened term](docs/screenshots/random-ten.png)

## Progress and reset

Opened terms have a **green background, accent border, checkmark, and Opened label**. Your overall progress is shown in the sidebar. **Reset clicked terms** clears opened markers across all subjects and makes those terms eligible for future shuffles again. It preserves saved terms, recent history, and the current batches; it does not shuffle automatically.

Use the bookmark beside a term or **Save term** on its definition to keep it in **Saved terms**. **Recently viewed** holds your last 50 definitions.

Progress is stored locally under Electron's user-data folder, normally `%APPDATA%\NeuroTerms`. It survives restarts and is separate from the original Terms and AI Terms apps. Moving the executable to another computer does not copy your progress. Ordinary use makes no network requests.

## Develop

Requires **Node.js 24** or later, npm, and Windows to package the Windows executable.

```powershell
npm ci
npm run setup
npm run desktop
```

All application code and glossary data are TypeScript. The Electron source is `electron/main.cts`; the build compiles it into `electron-dist/main.cjs`. The React interface lives in `src/App.tsx`. Build and test utilities use TypeScript `.mts` files, run directly by Node.js.

```powershell
npm run dev             # Vite development server at 127.0.0.1:5173
npm run typecheck       # Strict TypeScript checks, including desktop code and tests
npm test                # Content, filtering, shuffle, and storage tests
npm run build           # Type-check, build UI, and compile Electron entry point
npm run test:desktop    # Exercise the actual Electron window using an isolated profile
npm run package         # Create the portable Windows executable
npm run test:portable   # Launch the actual portable executable and verify a full restart
```

Packaging produces `release/NeuroTerms-1.0.0-Windows.exe` and `release/win-unpacked/NeuroTerms.exe`. For integration testing of the unpacked binary, run:

```powershell
node scripts/smoke-test.mts release/win-unpacked/NeuroTerms.exe
```

Test profiles and tool caches stay under `.cache/`, separate from everyday progress. The desktop tests cover all four subjects, search, filtering, definition navigation, bookmarks, opened colors, independent subject shuffles, final few terms, exhausted subjects, reset, full restart persistence, keyboard shortcuts, responsive layouts, offline behavior, and Electron isolation. Screenshots live in `docs/screenshots/` and `test-results/`.

## Edit the glossary

The four subject files are in `src/data/`. Each line contains `Name|Abbreviation|Definition`; an unused abbreviation is left empty. `src/data/terms.ts` assembles the glossary and derives stable IDs from names. Keep existing names and IDs stable when updating so that saved progress continues to match.

## Credits and references

The subject-and-definition study flow follows the owner's [Terms](https://github.com/SudoCold/terms) and [AI Terms](https://github.com/SudoCold/ai-terms) projects. NeuroTerms has its own design, glossary, icon, and independent local progress. Its brain icon is generated locally from geometric paths; interface icons are from [Lucide](https://lucide.dev/).

Definitions are original introductory explanations. Reference material consulted for selected concepts includes the Society for Neuroscience's [Brain Basics](https://www.brainfacts.org/brain-basics/), NICHD's [parts of the nervous system](https://www.nichd.nih.gov/health/topics/neuro/conditioninfo/parts), the Queensland Brain Institute's [neurons](https://qbi.uq.edu.au/brain-basics/brain/brain-physiology/how-do-neurons-work) and [action potentials and synapses](https://qbi.uq.edu.au/brain-basics/brain/brain-physiology/action-potentials-and-synapses), and the OpenStax [memory chapter overview](https://openstax.org/books/psychology-2e/pages/8-introduction).

The desktop shell uses an isolated context, a sandboxed renderer, disabled renderer Node.js access, a restrictive content security policy, denied permissions, and blocked external navigation.
