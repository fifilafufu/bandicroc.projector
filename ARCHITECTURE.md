# Architecture: today and 2.0

An overview for people: how the app is built now, where it strains, what will break first as use grows, and a proposed Architecture 2.0. A drawn version is in [`docs/architecture.html`](docs/architecture.html) (open it in a browser).
The exact code layout and data file formats stay in [`docs/architecture.md`](docs/architecture.md); this file is the big picture and does not repeat them.

Numbers below were measured on the code at version 1.4.1 (December 2026).

## 1. How it stands now

Bandicroc Projector is an **Electron** desktop app. Electron runs two kinds of process, and that split is the app's "backend" and "frontend". There is no server, no network back end and no database: everything lives on the one PC (by design, see "What we don't do" in `SPEC.md`).

| Layer | Where | Size | What it does |
|---|---|---|---|
| **Backend**: main process (Node.js) | `electron/` | 19 files, ~2.4k lines | Owns the disk and Windows: reads the materials folders, watches them, reads and writes the JSON data files, saves notes and worksheets into "My notes", serves files to the UI (`cm-file://`) and the theme CSS (`cmtheme://`), shows notifications, the snip key and overlay, pop-out windows, window place |
| **Bridge**: preload | `electron/preload.ts` + `shared/api.ts` | 74 IPC channels | The only door between the two sides. The UI can call these functions and nothing else; "save note copy" refuses any path outside "My notes" |
| **Frontend**: renderer (React + TypeScript) | `src/` | 132 files, ~19.7k lines | Every screen: Home, Category, Viewer (pdf.js, docx-preview, images), notes mode, Calendar (Week, Month, Year, Zen), dialogs, Settings, tours. It also holds the calendar's state, undo/redo, and builds exported PDFs (pdf-lib) |
| **Shared logic** | `shared/` | 37 files, ~6.8k lines | Pure TypeScript used by both sides: block schedules and classes, time and time zones, themes and contrast, plan/backup formats, answer sheet .docx writing |
| **Storage** | `%APPDATA%\BandicrocProjector\*.json` and the app folder in Documents | ~72 KB of JSON today | `settings.json`, `blocks.json`, `classes.json`, `goals.json`, `themes.json`, `notes-index.json`; "My notes" (`.marks.json` per file, filled-in worksheets), Screenshots, Answer sheets, Import-export folders |
| **Originals** | the main folders | any size | Read only, never written |

### How data flows

1. **Start**: the main process reads `settings.json` once and keeps it in memory; the window loads the theme CSS before first paint, then the UI asks for settings, blocks, classes, goals and themes over IPC.
2. **Browsing**: the UI asks `folder:categories` / `folder:level` / `folder:files`; the main process walks the folder tree and `stat`s every file each time. A recursive `fs.watch` on each main folder sends `folder:changed` (debounced 300 ms) and the UI asks again.
3. **Opening a file**: PDFs, Word files and answer sheets are read **whole** by `file:read` and copied over IPC as one byte array; images stream through `cm-file://`. Every open tab stays mounted (hidden tabs keep their document and canvases).
4. **Editing the calendar**: the renderer holds the state (`useBlocks`), changes it, and sends the **whole** `blocks`, `classes` or `goals` array back (`blocks:save` etc.). The main process writes the whole file again (temp file + rename) through one write queue shared by every data file.
5. **Reminders**: every 20 s the main process reads `blocks.json`, `classes.json` and `goals.json` from disk again to see what's due.
6. **Pop-out windows** are full copies of the React app in their own renderer process; settings changes are broadcast to them as patches.

### What is good and should stay

- A strict, small door between UI and disk; originals can't be written even by a UI bug.
- Atomic writes (temp + rename), one at a time; a broken file is kept as `<name>.broken-<time>`, not lost.
- Pure, well-tested shared logic (73 test files) that both sides use.
- Human-readable data files and portable plan / all-settings files.

## 2. Current bottlenecks

These are not slow today (the data is small), but each grows with use.

| # | Bottleneck | Where | Why it matters |
|---|---|---|---|
| B1 | **Whole-file saves.** One tick, drag or rename sends the whole `classes`/`blocks` array over IPC and rewrites the whole file, pretty-printed | `useBlocks.ts`, `store.ts` | Cost of every edit grows with all history ever made; `blocks.json` is already 47 KB |
| B2 | **The UI is the owner of calendar data.** The renderer holds the truth and saves it; `App.tsx` (Done at the end of a file) and `useBlocks` both save `classes` from their own copies; pop-out windows hold more copies | `App.tsx`, `useBlocks.ts` | Last write wins: two writers can silently undo each other's change |
| B3 | **One write queue for every file.** Settings, blocks, classes, notes index and themes wait in one line | `store.ts` (`inTurn`) | A big calendar write delays a small settings write and vice versa |
| B4 | **`settings.json` mixes preferences with live app state.** Open tabs and their scroll place, pop-outs, `doneFiles`, `imageRotation` sit beside the theme and shortcuts, and the whole file is rewritten for each | `store.ts`, `shared/types.ts` | The file is rewritten often; `doneFiles` and `imageRotation` never shrink |
| B5 | **No file index.** Every listing walks and `stat`s the tree again; Home counts files recursively per tile; any change anywhere in a main folder makes every window re-list, and the Calendar re-reads every pinned folder | `files.ts`, `watch.ts`, `useBlocks.ts` | Big or synced folders (OneDrive) trigger repeated full scans |
| B6 | **Whole-file reads and kept-alive tabs.** PDFs and Word files are read fully into the main process, then copied into the renderer; hidden tabs keep their pdf.js document and canvases | `main.ts` (`file:read`), `Viewer.tsx`, `TabStrip` | Memory grows with file size × open tabs × windows |
| B7 | **Heavy work on the UI thread.** Exporting notes into a PDF (pdf-lib), reading a document's colours, joining PDF text pieces run in the renderer | `exportNotes.ts`, `docColors.ts`, `textMerge.ts` | Large files freeze the window while they run |
| B8 | **Reminders poll the disk.** Three JSON files read and parsed every 20 s | `electron/reminders.ts` | Wasted work that grows with the files |
| B9 | **Hand-wired IPC and ad-hoc migrations.** Each feature touches `main.ts`, `preload.ts` and `shared/api.ts`; payloads (except settings) aren't checked at the door; data files have no version number, old shapes are fixed field by field | `electron/*`, `store.ts` | Easy to miss a place; schema changes get riskier over time |
| B10 | **Very large components.** `WeekGrid.tsx` 1,096 lines, `BlockDialog.tsx` 1,047, `App.tsx` 921 (routing, tabs, keys and Done ticking in one) | `src/` | Hot spots where changes collide and re-renders are broad |

### Grouped by kind

About half is storage and memory, but not all of it:

| Kind | Bottlenecks (and risks) | Shows up when |
|---|---|---|
| **Storage**, the biggest group | B1, B3, B4, B8 (R1, R2, R6, R8) | History grows over the years |
| **Memory** | B6 (R5) | Large PDFs and many open tabs |
| **Data safety**, the most important | B2 (R3) | Already possible today: two windows save their own copy of the calendar and the last one wins, so a tick can vanish. It depends on timing, not size |
| **Responsiveness** (processor time) | B5, B7 (R4) | Big folders and big exports freeze the window |
| **Code upkeep** | B9, B10 | Not slow; makes future changes riskier |

None of the speed issues is felt at today's data size (~72 KB). If only one change is made, make it A1 (the main process owns the data): it fixes data safety and also makes every save small.

## 3. Problems ahead

What breaks first as the app is used for longer and harder.

| # | Scenario | What happens with today's design | Linked to |
|---|---|---|---|
| R1 | **Years of history.** About 8 blocks a day for 3 years is ~8,700 class records (~2 MB of pretty JSON at the ~230 B per record measured today) | Every tick rewrites and re-sends all of it; Year view and Time per block loop over everything on each render; reminders re-parse it every 20 s | B1, B8 |
| R2 | **Too much input at once.** Fast drags, holding Ctrl+Z, ticking many blocks with Select, bulk edits of "every block of a name" | Each step queues a full-file write behind the last; saves pile up and the window waits; a crash mid-burst loses whatever is still queued | B1, B3 |
| R3 | **Many windows editing.** The Calendar open while a pop-out file is ticked Done, or a plan imported while editing | Two copies of `classes` save over each other; a tick can vanish | B2 |
| R4 | **A huge materials folder.** Tens of thousands of files, deep folders, a synced cloud folder that touches files often | Home and Category slow down; each sync event re-scans everything, in every window | B5 |
| R5 | **Large or many PDFs.** 300 MB scanned books, 15 tabs, 3 pop-outs | Memory climbs into gigabytes; exporting notes freezes the UI | B6, B7 |
| R6 | **Heavy notes.** Thousands of pen strokes on long PDFs | Each save rewrites the whole `.marks.json` and the whole notes index | B1 |
| R7 | **Growing settings.** More features each adding fields to one flat file | Longer start-up cleaning code, more chances an old file is misread, `doneFiles`/`imageRotation` keep growing | B4, B9 |
| R8 | **Disk trouble.** Power cut, antivirus lock, a full disk | Atomic writes protect a single file, but there is no rolling backup to go back a day | B1 |

## 4. Architecture 2.0

The goal: keep everything local and simple (no cloud, accounts, server or background service, per `SPEC.md`), but make **the main process the single owner of data**, make **every save small**, and keep **heavy work off the UI thread**.

```
 Renderer windows (React)            Main process (Node)                       Disk
 ┌─────────────────────┐  commands  ┌──────────────────────────────┐        ┌───────────────────┐
 │ screens, viewers    │──────────▶│ Command router (typed, checked)│        │ data.db (SQLite,  │
 │ view state only     │           │   ├─ Calendar store            │──────▶│  WAL): blocks,    │
 │ subscribe(query)    │◀──────────│   ├─ Settings / UI-state store │ small  │  classes by date, │
 └─────────────────────┘  patches   │   ├─ Notes store               │ writes │  goals, settings, │
        ▲  range reads              │   └─ Reminders (in memory)     │        │  file state, index│
        │  (cm-file://)             │ File index (incremental)       │        │ daily backups     │
 ┌──────┴──────────────┐           └──────────────┬───────────────┘        └───────────────────┘
 │ Web Workers:        │                          │ jobs
 │ pdf.js, pdf-lib     │           ┌──────────────▼───────────────┐
 │ export, doc colours │           │ Utility process: folder scan, │
 └─────────────────────┘           │ thumbnails, big exports       │
                                   └──────────────────────────────┘
```

| # | Change | Fixes |
|---|---|---|
| A1 | **Main process owns the data.** The UI sends small commands (`class.tick {blockId, date}`, `block.move {...}`) instead of whole arrays. The main process applies them with the same pure functions in `shared/`, saves, and broadcasts a patch to every window. Undo/redo becomes a list of commands with their inverses, kept in the main process | B1, B2, R2, R3 |
| A2 | **SQLite storage (WAL mode).** One `data.db` with tables per kind: `blocks`, `presets`, `classes` (keyed and indexed by date), `goals`, `settings` (key/value), `file_state` (per file: done day, rotation, last place), `notes_index`, `file_index`. Each edit is one small transaction; a burst of commands is one batch. Plan, presets, key date, theme and all-settings files stay JSON for carrying between PCs. Lighter first step if SQLite is too much: split `classes.json` per year and each store into its own write queue | B1, B3, R1, R2, R6 |
| A3 | **Split settings by how often they change.** Preferences (look, shortcuts, calendar choices) / session state (screen, tabs, pop-outs; written at most every second and on close) / per-file state in `file_state`, with entries for deleted files pruned | B4, R7 |
| A4 | **A file index.** Built once in a utility process, kept up to date from the watcher's changed paths (only those are re-`stat`ed), with tile counts kept as running totals. Windows query it instead of walking the disk; pinned folders refresh only when their own folder changed | B5, R4 |
| A5 | **Stream files, sleep idle tabs.** pdf.js loads PDFs from `cm-file://` with range requests instead of one big copy; tabs not seen for a while drop their document and keep only their place and unsaved work, and come back on click | B6, R5 |
| A6 | **Heavy work in workers.** pdf-lib export, document colours and text joining move to Web Workers; big folder scans and thumbnails to the utility process. The window stays responsive with a progress spinner | B7, R5 |
| A7 | **One typed contract for IPC.** Each command defined once (name, payload checker, result type) in `shared/`; preload and handlers are generated from that list; every payload is checked at the door. Commands grouped by area (files, calendar, notes, settings, windows) | B9 |
| A8 | **Versioned data and backups.** A schema version in the database with numbered migrations run once at start; a rolling daily copy of `data.db` (last 7) in the data folder; the importer of old JSON files is one migration | B9, R7, R8 |
| A9 | **Reminders from memory.** The reminder check reads the in-memory calendar store and wakes at the next due time instead of re-reading files every 20 s | B8, R1 |
| A10 | **Smaller UI pieces.** `App.tsx` split into a router, a tab manager and command hooks; `WeekGrid`/`BlockDialog` split by section; components subscribe to just the data they show (e.g. `useSyncExternalStore` over the main-process store), and Week/Month/Year read classes by date range, with Year totals done as database queries | B10, R1 |

### Order to do it in

Each step works on its own and can ship by itself:

1. **A3 + A9 + separate write queues**: small, no new dependencies, removes most needless writes and polling.
2. **A1 (commands) on top of today's JSON files**: one owner of data; fixes lost updates between windows.
3. **A2 + A8 (SQLite with migrations and backups)**: small saves, history that scales; old JSON imported once and kept as a backup.
4. **A5 + A6 (streaming, sleeping tabs, workers)**: memory and freezes on big files.
5. **A4 (file index)**: only needed once folders get large.
6. **A7 + A10 (typed IPC, smaller components)**: ongoing, done alongside the steps above.

### What stays the same

- Electron + React + TypeScript, pdf.js, docx-preview, pdf-lib.
- The strict door between UI and disk; originals never written; notes only in "My notes".
- No cloud, accounts, sharing, server or background service; nothing runs while the app is closed.
- Plan and all-settings files as portable JSON.

### Costs and risks of 2.0

- SQLite needs a native module (`better-sqlite3`) rebuilt for Electron, or Node's built-in `node:sqlite` once Electron ships a Node where it is stable; the installer grows by a few MB.
- The data stops being a set of readable JSON files; an "Export as JSON" stays for inspection.
- Moving undo/redo into the main process changes a well-tested part of the Calendar; it needs its tests ported first.
