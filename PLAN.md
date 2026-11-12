# Build plan

Status: **approved** (2026-11-01). Work through the steps in order.

Each step is small and ends in something you can run and check yourself.
Tick the box (`- [x]`) only when every "done when" check passes. Each finished step is its own git commit.
A finished step keeps one sentence here; its full notes and "done when" checks are in `docs/history/plan-steps.md`.

## Tech stack

| Part | Choice | Why |
|---|---|---|
| App shell | **Electron** + **electron-vite** | Windows desktop app built with web tech; only needs Node.js to build (no Rust/C# toolchain). Gives real file system access, folder watching, native folder picker. |
| UI | **React** + **TypeScript** | Component model fits the screen list; types catch mistakes early. |
| Styling | Plain CSS with CSS variables | VISUALS.md is written as CSS tokens; no framework needed. |
| PDF viewing | **pdfjs-dist** (Mozilla pdf.js) | Same engine as Firefox; renders pages lazily and has a selectable text layer. |
| Saving annotated PDFs | **pdf-lib** | Writes a new PDF copy with the marks drawn in; never touches the original. |
| Drawing | HTML canvas per page, strokes stored as vector data (in page coordinates) | Marks stay sharp and aligned at every zoom level; undo/redo is just a list. |
| Data storage | JSON files in `%APPDATA%\BandicrocProjector\` | Data is tiny (settings, blocks, goals, index). Readable, easy to back up. No database. |
| Tests | **Vitest** (logic: theme maths, dates, index) + **Playwright for Electron** (a few click-through tests) | |
| Installer | **electron-builder** (NSIS `.exe` installer) | Start-menu shortcut, normal uninstall. |
| Fonts | `@fontsource/*` woff2 files copied into the app | Bundled locally, works offline. All are OFL-licensed. |

## App structure

```
/electron
  main.ts          window, menu, IPC handlers
  preload.ts       safe bridge: exposes only the functions the UI needs
  files.ts         scan main folder, watch for changes, list PDF/PNG/JPG only
  store.ts         read/write JSON data files (atomic write: temp file + rename)
  notes.ts         save annotated copies into "My notes", keep the index
/src (UI, React)
  app/             routing between screens, global keyboard shortcuts
  screens/         FirstRun, Home, Category, Viewer, Calendar
  dialogs/         Settings, Appearance
  viewer/          PdfView, PngView, zoom/pan, page virtualisation
  annotate/        tools (pen, highlighter, text, eraser), history (undo/redo), toolbar
  theme/           fallback tokens, bundled font faces (the theme engine is shared/theme.ts)
  components/      Button, Card, Pill, Tabs, Dialog, Tooltip, Toast, Spinner...
/shared            types used by both sides (Settings, Goal, NoteIndexEntry)
/tests             vitest + playwright
```

The UI never touches the disk directly. It asks the main process through a small, fixed set of functions (list folder, read file, save note copy, load/save data). The "save note copy" function refuses any path outside "My notes", so originals can't be overwritten even by a bug in the UI.

Running from the project, the `BANDICROC_DATA_DIR` environment variable points the app at a test data folder instead.

Data files in `%APPDATA%\BandicrocProjector\` (before the rename to Bandicroc Projector this was `%APPDATA%\ClassMaterials\`; on first start, if only the old folder exists, its `settings.json` is moved over):
- `settings.json` — main folder path, mode (`themeMode`), theme (`themeId`), UI scale, shortcuts, calendar view (`calendarView`), zen scene, zoom, nights and mirroring (`zenScene`, `zenZoom`, `zenNights`, `zenFlip`), breathing seconds (`breath`), latitude (`latitude`), tours already seen (`toursSeen`), calendar time range, calendar start date (`calendarBeginsOn`), days off, block palette, notifications on/off
- `themes.json` — `Theme[]` (`shared/theme.ts`): your own themes, and edited built-ins under the built-in's id
- `notes-index.json` — `{ originalPath, copyPath, lastEdited }[]`
- `lessons.json` — from the lessons list, which was removed after 3.7. The app no longer reads it, and an existing file is left where it is
- `blocks.json` — `{ blocks, presets }`: time blocks `{ id, title, emoji, color, weekday, start, end, date?, series?, countsAsLesson? }[]` (minutes from midnight; `date` only on one-time blocks; `schedule?` is `{ kind: weekdays, weekdays, from?, until?, untilGoal? }` or `{ kind: every, days, from, until?, untilGoal? }` or `{ kind: weeks, weeks, from, until?, untilGoal?, gaps? }`, with `gaps` as `{ after, weeks }[]`, where `untilGoal` is a goal's id, and `until` and `untilStart` are kept at its date and start) all presets `{ id, title, emoji, color, minutes, countsAsLesson? }[]`, and `presetsReady` once a starter set was picked (a file from before starter sets gets the old built-in presets, `LEGACY_PRESETS`)
- `classes.json` — what's set on one class of a block, under the date its schedule gave it: `{ blockId, date, cancelled?, movedTo?: { date, start, end }, topic?, startedAt?, doneAt? }[]` (Pinned folders, in Extras, would add `filePath`). A one-time block's entry has `once` as its date, because its real date changes when it's dragged. A class with nothing set has no entry
- `goals.json` — `{ id, title, date, highPriority, start?, end? }[]` (minutes from midnight)

---

## Phase 0 — Skeleton

- [x] **0.1 Project scaffold** Electron + Vite + React + TypeScript scaffold; `npm run dev` and `npm test` work.

- [x] **0.2 Base look: Classic dark/light tokens** Classic dark/light colours as CSS variables following Windows, no white flash on start, UI chrome not selectable.

## Phase 1 — Folder browser + viewer (first usable version)

- [x] **1.1 Settings storage** `settings.json` in `%APPDATA%\BandicrocProjector\`, read and written safely (temp file + rename).

- [x] **1.2 First-run screen** First-run screen picks the main folder by button or drag and drop, and remembers it.

- [x] **1.2b Desktop shortcut (added)** `npm run shortcut` makes the "Bandicroc Projector (dev)" desktop shortcut to the built app (`npm run build` first).

- [x] **1.3 Home: category tiles** Home shows one live tile per subfolder with its file count; the folder path is hidden behind an eye button.

- [x] **1.4 Category screen: file list/grid** Category screen lists PDF/PNG/JPG only (list or grid, nested folders as sections), served read-only through `cm-file://`.

- [x] **1.5 Live folder updates** The main folder is watched, so added, removed and renamed files show within 2 seconds.

- [x] **1.6 Image viewer (PNG, JPG)** Image viewer with fit, zoom 25–400% at the mouse, pan, keyboard keys and a fading toolbar.

- [x] **1.7 PDF viewer** pdf.js viewer with lazy pages, selectable text, zoom, page jump, and bundled fonts/CMaps for offline use.

- [x] **1.7b Page thumbnails sidebar (added)** PDF page thumbnails sidebar, drawn lazily, with show/hide remembered.

## Phase 2 — Test mode (annotations)

- [x] **2.1 Test-mode toolbar** Test-mode toolbar floats over the document and fades when the mouse is idle.

- [x] **2.2 Pen** Pen with colours and 3 sizes, strokes kept in page coordinates; Space + drag moves the page.

- [x] **2.3 Highlighter** Highlighter snaps to selected PDF text, or is a freehand marker on images and scans, blended with multiply.

- [x] **2.4 Text box** Text boxes: place, type, move, edit, with colours and 3 sizes.

- [x] **2.4b Windows installer (moved up from 5.1)** `npm run dist` builds the NSIS installer (pause ESET first); unsigned, so SmartScreen asks once.

- [x] **2.5 Eraser** Eraser removes whole marks by click or drag, 3 sizes.

- [x] **2.6 Undo / redo** Undo/redo (Ctrl+Z / Ctrl+Y, toolbar buttons), up to 200 steps per open file.

- [x] **2.7 Save as copy in "My notes"** Saving writes into "My notes" next to the main folder (never inside it), mirroring its folders; originals are never touched.

- [x] **2.8 Notes index, "notes" entries, continue editing** Files with notes get a "notes" entry beside them; marks stay editable, and leaving with unsaved marks asks Save / Discard / Cancel.

- [x] **2.9 Edit marks (added)** Edit marks tool: select a mark to recolour, move or delete it, with undo.

- [x] **2.10 Notes as a light layer, export on demand (added, moved up from Extras)** Notes are saved as a small `<file>.marks.json`; an export icon merges them into a PDF/PNG/JPG copy, and an eye button hides them.

## Phase 3 — Calendar and goal

- [x] **3.1 Lessons data + list** Calendar screen opened from Home (its lessons list was later removed; classes are marked on blocks).

- [x] **3.2 Weekly calendar grid** Weekly grid with a chosen time range, today marked, a now line, and past time dimmed.

- [x] **3.3 Time blocks and presets** Time blocks and presets with emoji and colour tags from a switchable palette; click to add, drag to move, box-select to delete.

- [x] **3.4 One-time blocks** One-time blocks, shown dashed on their own date, with week arrows.

- [x] **3.5 Schedules and days off** Schedules (weekdays or every N working days, with dates), custom days off, and single classes cancelled or moved.

- [x] **3.6 Topics per class** Each class can have a topic, optionally copied and numbered onto the next classes.

- [x] **3.7 Started and done** Blocks that count as lessons get a circle per class: not started, started, done.

- [x] **3.8 Goals** Goals with dates and high priority, countdown pills above the week, and schedules that can end at a goal.

- [x] **3.8b View and edit modes (added)** The Calendar opens read-only; Edit calendar shows every editing control until Done editing.

- [x] **3.8c Accent follows the palette (added)** The calendar palette sets the app accent (grey, or the complement for one-family palettes); since 4.5 only for themes with "Accent follows the calendar palette" on.

- [x] **3.8d Dragging moves the whole series (added)** Dragging a class moves its whole block (later replaced by the move modes in 3.8f).

- [x] **3.8e Every few weeks (added)** Every-N-weeks schedules, with one gap that can be made longer.

- [x] **3.8f Move modes (added)** Right-click switches what a drag changes: only this block, this weekday from now on, or all days from now on (`applyMove` in `shared/classes.ts`).

- [x] **3.8g Goals on the calendar (added)** Goals with From/To times show on the calendar in the alert colour, and classes after them that day are dropped.

- [x] **3.11 Stat pill on Home** A days-left pill for the nearest goal on Home opens the Calendar.

- [x] **3.12 Notifications** Windows notification 5 minutes before a lesson block while the app is open; can be turned off in Settings.

- [x] **3.12b Calendar start date (added)** "Calendar starts" date blanks everything before it.

- [x] **3.12c Plan file (added)** Plan file exports and imports the whole calendar as one JSON file (`shared/plan.ts`), replacing after asking.

**MVP from SPEC.md is reached here.**

## Phase 4 — Settings and appearance

- [x] **4.1 Settings dialog** Settings dialog with interface size (80–150%) and the main folder.

- [x] **4.2 Keyboard shortcuts editor** Editable keyboard shortcuts with conflict detection and Swap (`shared/shortcuts.ts`).

- [x] **4.3 Theme engine (logic only, unit-tested)** Theme engine in `shared/theme.ts` derives every colour from 4, fixes contrast in 5% steps and reports what changed.

- [x] **4.4 Bundled fonts** Inter, Nunito, Atkinson Hyperlegible, Lora and Playfair Display bundled for offline use (`src/theme/fonts.css`, made by `scripts/make-fonts-css.mjs`).

- [x] **4.5 Appearance dialog** Appearance dialog (Settings → Appearance) with Mode for Classic, theme cards, live edits, per-theme "Accent follows the calendar palette", and the theme served as `cmtheme://` before first paint.

- [x] **4.6 Day themes + theme import/export** Koi, Forest and Mountains themes and a "Follows the time of day" switch fade between day and night on a sun clock (`shared/sun.ts`, latitude in Settings), shared with the zen scenes; themes export and import as JSON; Street removed.

- [x] **4.7 First-use tours (added)** Each screen shows a short spotlight tour the first time it opens (`src/tour/`, `toursSeen` in settings), only on new installs, with Show again under Tours in Settings.

- [ ] **4.8 Goals file (added)**
  The Goals dialog gets Export… (also read-only) and Import… (Edit calendar only), like the presets file: `{ kind: 'bandicroc-goals', version: 1, goals }` (`shared/goals.ts`). Import shows the goals in the file, then Replace mine or Add to mine (Import when there are none); Add skips a goal I already have with the same name and date. With Replace, a block ending at a goal that goes keeps its end date (as when deleting it); a goal with the same id stays attached to its blocks, which follow its date. A file that isn't a goals file changes nothing.
  *Done when:* exporting my goals, deleting one and importing the file with Add brings it back without doubles; Replace with a file of other goals swaps them and blocks that ended at the old goals keep their dates; a presets or plan file is refused with a note; in read-only mode only Export shows.

- [x] **4.9 Clear all goals, hard reset (added)** Clear all in the Goals dialog, and Reset everything in Settings (type RESET): My notes to the Recycle Bin, app data deleted, restart as a new install (`electron/reset.ts`).

## Phase 5 — Packaging

- [ ] **5.1 Final installer**
  The installer itself was built early as 2.4b. Here: give the app its own icon, set the version to 1.0.0, and build the installer for the finished app.
  *Done when:* installing the new `.exe` over an older install keeps all data and shows every feature; the Start-menu entry and the app window show the app's own icon.

## To do / known issues

Reported, not fixed yet. Fix only when asked; each fix is its own commit.

- [x] **Week view gets muddy as time passes.** The time-of-day colours (4.6) weren't designed with the Week view in mind. The outer colour may change with the time, but the frame the blocks sit in must stay constant and clear, not muddy.
  *Check:* with a day theme, drag Test time from 12:00 to 23:00 in Week view; the grid behind the blocks keeps the same clean look while the area around it changes.
- [x] **A moved or resized block gets locked to one move mode.** After changing a block's time (moving, longer, shorter) with "Only this class", it can no longer be changed with "This weekday from now on" or "All days from now on", and the other way round. Any block, however it was changed before, must stay editable with every move mode. Also rename "Only this class" to "Only this block".
  *Check:* move one class with "Only this block", then move the same block with "This weekday from now on" and with "All days from now on": both work. Then the other way round, and also for making it longer or shorter.

## Extras

Not part of the MVP. Picked up only when asked for.

- [x] **Zen view** Zen view: the calendar beside a quiet scene that follows the time of day, with clock, what's next, a calm line and box breathing (`shared/zen.ts`).

- [x] **Pixel-art zen scenes** Forest, Koi and Mountains in pixel art, with colours blended minute by minute from keyframes and a text plate kept readable (`src/calendar/pixel/`, `shared/pixel.ts`).

- [ ] **Balmy nights, mirrored scenes**
  Zen nights Crisp/Balmy in Settings for every scene, and a button that mirrors the scene (not Koi).
  *Done when:* with Balmy, every scene stays warm after sunset (violet sky, turquoise koi water) and with Crisp it looks as before; the mirror button flips Forest and Mountains and is remembered after a restart.

- [ ] **Theme follows the zen scene**
  A "Theme follows the zen scene" switch in Appearance (`zenTheme` in settings): while zen is open, the app wears the Koi, Forest or Mountains theme of the scene; everywhere else, and while Appearance is open, the chosen theme.
  *Done when:* with the switch on and Sage chosen, picking Koi, Forest and Mountains in zen changes the whole app to that theme; going to Week, Home or a category shows Sage again; with the switch off, zen keeps Sage; the switch is remembered after a restart.

- [ ] **Starter sets and a neater preset bar**
  Presets get their own section under the editing row (PRESETS heading with Starter sets, Import…, Export…). The first Calendar open asks "I'm a…" (job, student, free time, my own) and shows a tick-grid of presets for it, Meal/Sleep/Shower ticked in every set; Replace or Add to mine when presets exist. All presets are stored (`presetsReady` in `blocks.json`); existing calendars keep their presets, now deletable. Presets files (`shared/presets.ts`); plan import asks whether to add the plan's new presets, leaving their blocks out if not.
  *Done when:* a fresh data folder opens the Calendar on the starter screen and Student with its ticks fills the bar; Starter sets → Job → Add to mine adds without duplicates, Replace swaps them and blocks stay; my existing presets show unchanged, each with ×; Export then Import of presets works with Replace and Add; importing a plan with a preset I don't have asks, and Leave out drops its blocks.

- [ ] **Fuller starter sets, changed before adding, Select tool**
  Starter sets in groups with every x/y name split in two and no duplicates in a set (job: work, breaks, shifts and days, everyday life; student: school subjects, university, study and activities, everyday life), Polish unticked. Chips show their length; double-click one to change it before adding; Select gives several chips the same length, colour or lesson setting, and the same Select is in the PRESETS line (`BulkPresetDialog.tsx`), where it can also delete the selected presets. A Starter sets tour explains both and that presets can be edited later. Esc closes only the dialog on top; in a set's grid, Esc or a click outside goes back to the cards. Meal covers lunch (no Lunch preset). Settings is a list of rows with buttons (Calendar and Keyboard shortcuts open their own windows, interface size is in Appearance). The block dialog has How long next to From and To. The Edit calendar tour says Sleep blocks aren't needed.
  *Done when:* the student set shows Polish unticked, subjects at 1h and Lab/Studio at 1h 30m; double-clicking a chip and changing its length shows the new length and it is added that way; Select → two chips → Change… → 30 minutes changes both; the tour shows the first time the grid opens; in Edit calendar, Select → two presets → a new colour recolours their blocks, and Select → three presets → Delete… removes all three after one confirmation, their blocks staying; Settings → Calendar → Open… shows latitude, zen nights and notifications, and Esc goes back to Settings; How long = 2 hours in a block sets To two hours after From.

- [ ] **Real moon in the zen scenes**
  The moon follows the real sky, worked out offline from the date, time and latitude (`shared/moon.ts`): its phase (lit part, waxing lit on the right), and its rise and set times, about 50 minutes later each day. It can be missing at night (around new moon) and up in the day as a pale disc beside the sun; the Koi reflection follows it. The Test date slider shows other days.
  *Done when:* the phase on a few dates matches a moon calendar (full, first quarter, new); on a full-moon date it rises near sunset and is up all night; on a new-moon date the night sky has no moon; a waning moon shows in the morning sky; Forest, Mountains and Koi all draw it.

- [ ] **Pinned folders (was 3.9, moved here)**
  Pin a folder from the materials to a block, in file name order with numbers sorted as numbers (2 before 10). Its files become the topics of the block's classes, so the schedule decides the dates and each class opens its file. Files added later join at the end; a class whose file was deleted is marked "File not found". Pins are stored in `pinned-folders.json` as `{ path, blockId }[]`, and the file of a class as `filePath` in `classes.json`; the original files are only read.
  *Done when:* a folder of 5 files linked to a weekly block puts one file on each of the next 5 classes, in order; a class opens its file; marks survive a restart; the files in the folder are unchanged.
