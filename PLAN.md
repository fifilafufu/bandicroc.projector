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
- `settings.json` — main folders (`mainFolders`), names set in the app (`folderNames`, by path), hidden names (`hiddenNames`), mode (`themeMode`), theme (`themeId`), UI scale, shortcuts, calendar view (`calendarView`), zen scene, zoom, nights and mirroring (`zenScene`, `zenZoom`, `zenNights`, `zenFlip`), breathing seconds (`breath`), latitude (`latitude`), tours already seen (`toursSeen`), calendar time range, calendar start date (`calendarBeginsOn`), days off, block palette, notifications on/off
- `themes.json` — `Theme[]` (`shared/theme.ts`): your own themes, and edited built-ins under the built-in's id
- `notes-index.json` — `{ originalPath, copyPath, lastEdited }[]`
- `lessons.json` — from the lessons list, which was removed after 3.7. The app no longer reads it, and an existing file is left where it is
- `blocks.json` — `{ blocks, presets }`: time blocks `{ id, title, emoji, color, weekday, start, end, date?, series?, countsAsLesson?, note?, link?, folder?, folderStart?, perClass?, leftOut?, group?, part?, breaks?, order? }[]` (minutes from midnight; `date` only on one-time blocks; `link` is `{ label, url, from }`, the "Every block" web link shown on every class from `from` on unless the class has its own, shared by every part of a split block; `schedule?` is `{ kind: weekdays, weekdays, from?, until?, untilGoal? }` or `{ kind: every, days, from, until?, untilGoal? }` or `{ kind: weeks, weeks, from, until?, untilGoal?, gaps? }`, with `gaps` as `{ after, weeks }[]`, `breaks` as `{ title, start, minutes }[]` (start in minutes after the block starts), where `untilGoal` is a goal's id, and `until` and `untilStart` are kept at its date and start) all presets `{ id, title, emoji, color, minutes, countsAsLesson? }[]`, and `presetsReady` once a starter set was picked (a file from before starter sets gets the old built-in presets, `LEGACY_PRESETS`)
- `classes.json` — what's set on one class of a block, under the date its schedule gave it: `{ blockId, date, cancelled?, movedTo?: { date, start, end }, topic?, link?: { label, url }, files?, startedAt?, doneAt? }[]`. A one-time block's entry has `once` as its date, because its real date changes when it's dragged. A class with nothing set has no entry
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

- [x] **4.8 Goals file (added)** Goals export and import (Replace or Add to mine) as a `bandicroc-goals` file (`shared/goals.ts`); Import only in Edit calendar.

- [x] **4.9 Clear all goals, hard reset (added)** Clear all in the Goals dialog, and Reset everything in Settings (type RESET): My notes to the Recycle Bin, app data deleted, restart as a new install (`electron/reset.ts`).

## Phase 5 — Packaging

- [x] **5.1 Final installer** Version 1.0.0 with the bandicroc icon; `npm run dist` builds the installer, which installs over an older version and keeps all data.

## To do / known issues

Reported, not fixed yet. Fix only when asked; each fix is its own commit.

- [x] **Week view gets muddy as time passes.** The time-of-day colours (4.6) weren't designed with the Week view in mind. The outer colour may change with the time, but the frame the blocks sit in must stay constant and clear, not muddy.
  *Check:* with a day theme, drag Test time from 12:00 to 23:00 in Week view; the grid behind the blocks keeps the same clean look while the area around it changes.
- [x] **A moved or resized block gets locked to one move mode.** After changing a block's time (moving, longer, shorter) with "Only this class", it can no longer be changed with "This weekday from now on" or "All days from now on", and the other way round. Any block, however it was changed before, must stay editable with every move mode. Also rename "Only this class" to "Only this block".
  *Check:* move one class with "Only this block", then move the same block with "This weekday from now on" and with "All days from now on": both work. Then the other way round, and also for making it longer or shorter.
- [x] **Week card ignores the theme.** The Week card wears the app's own colours at every time of day, with a firmer edge (`.week-card` in `components.css`).
- [x] **Zen scenes don't fit wide or big screens.** On cards wider than 2:1 the scene shows more land to the right instead of zooming in, with the same pixel size everywhere (`viewFor`, `sceneSpan` in `src/calendar/pixel/raster.ts`).
- [x] **Sideways swaps fail by hand with narrow blocks.** A sideways drag within its own day lets through more up-and-down wobble the further it goes (`SIDEWAYS_SLOPE` in `useWeekDrag.ts`).
- [x] **A short block can't change sides.** A side drop tries the orders of the whole group of overlapping blocks and takes the one nearest the drop that moves the fewest others (`sidesAfterDrop` in `shared/blocks.ts`).
- [x] **Cramped blocks are unreadable.** Every block that can't show its text whole drops the time first, then the name, and keeps its emoji (`BlockBody.tsx`, `BlockTitle.tsx`).
- [x] **Muddy dark colours and grey edges.** Five values per hue (`blockShades` in `shared/colors.ts`): deeper values keep their colour strength, a block's edge is one value deeper and its breaks one value lighter.
- [x] **"Block", not "class" or "lesson".** Everything on screen says "block", and "Counts as a lesson" is "Counts as tickable"; the stored names (`countsAsLesson`, `classes.json`) stay.

## Calendar: block dialog and repeats

- [x] **Block dialog in folding sections** The block dialog has folding sections (This block, Time, Details, Links and files) with dividers inside, remembered open or closed (`DialogSection.tsx`); topic and link each have their own Repeat for (`linkRun`).
- [x] **Every day, several times a day, typed length** Every day in Repeats, a Times a day list that sets up grouped blocks (`group`, `part`; `withDayTimes` in `shared/blocks.ts`), and a typed How long (`LengthInput.tsx`, `parseLength`).
- [ ] **A web link on every block**
  Under Web link in the block dialog, "Every block from now on" puts the link on every block of it from the clicked one on, with no end (Repeat for is greyed out). Stored once on the block as `link: { label, url, from }` (`blockLinkOn` in `shared/classes.ts`), shared by every part of a split block and carried in plan files; a block with its own link keeps it. Turned off with the same link, it stays on that block (and its Repeat for) as its own; turned off with another link typed, only that block gets the new one and the rest keep the every-block link; emptied, it comes off every block.
  *Done when:* a link set to Every block on a daily block shows its link mark and opens from the block details on every later block, weeks and months ahead, also after a restart; a link set on one single block wins there; turning it off takes it off the following blocks; tests and typecheck pass.
- [ ] **Blocks finished early**
  A tickable block ticked done before its planned end shows the rest of its time as freed: in Week, Zen 1 and Zen 2 the part after the tick is washed out toward the page, with "done early" and how long was freed when there's room (`doneEarlyAt` in `shared/classes.ts`, `DoneEarlyTail.tsx`); the block keeps its planned time and the plan isn't changed. In zen, from the tick until the planned end, the status says "🎨 Art History done · 1h 1 min freed up" with a countdown to the next planned thing under it ("45 min until Geography at 21:30", or "Free for the rest of the day"). Unticking brings the block back as it was.
  *Done when:* a block 18:00–21:00 ticked done at 19:59 shows a faded "done early · 1h 1 min freed" tail from 19:59 in Week and zen; the zen status reads "… done · 1h 1 min freed up" with the next block's countdown under it, and goes back to "… now, … left" after unticking; a block ticked done after its end looks as before; tests and typecheck pass.
- [x] **Breaks inside a block** Blocks can have breaks (`breaks` on the block, `breaksIn` in `shared/blocks.ts`), drawn as striped bands (`BreakBands.tsx`) that move and resize with the block.

## Homework worksheets

Word worksheets that are filled in and sent back. Pages files are left out: the teacher offers Word too.

- [ ] **Word files in the folders**
  `.docx` files are listed in categories and on blocks beside PDF, PNG and JPG, with their own icon. Opening one shows its text, tables and images read-only in the viewer (`docx-preview`), laid out close to Word.
  *Done when:* a `.docx` in a main folder shows in its category and opens in the viewer with its headings, tables and images; a file put on a block opens from the block; other file types still don't show.
- [ ] **Fill in a worksheet**
  A Fill in button in the viewer of a `.docx` makes its paragraphs and table cells clickable to type in. Save writes a Word copy into "My notes" (the original is only read), keeping everything else in the file as it was (the copy is the original's zip with only `word/document.xml` changed). The copy's name starts with my name, typed once and kept in settings (`ownerName`). Reopening the worksheet continues from the copy.
  *Done when:* answers typed into a worksheet with a table are in the saved copy when it's opened in Word, where the teacher's formatting is unchanged and comments can be added; the copy is named "<my name> <file>.docx" in "My notes"; the original's bytes are unchanged; reopening shows the answers.
- [ ] **Homework as a goal with its file**
  A goal can have a file attached (picked from the main folders). Its pill and its block on the calendar open the file, a worksheet straight in Fill in. No separate list: homework is a goal.
  *Done when:* a goal "Homework" with a worksheet attached counts down in the pills, and clicking it opens the worksheet; after a restart and a goals export/import the file is still attached; a deleted file says "File not found".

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

- [x] **Real moon in the zen scenes** The zen moon shows its real phase and rises and sets at its real times for the latitude, worked out offline (`shared/moon.ts`).

- [ ] **Block details: note and pinned folder**
  The block dialog gets a Details part with a Note (free text about the block, such as the room or the teacher) and a Folder row: Pin a folder… picks a folder inside a main folder, Unpin takes it off. The folder's files, in file name order with numbers sorted as numbers (2 before 10), become the topics of the block's classes from the next class on, so the schedule decides the dates; a topic typed by hand wins over the file. Clicking the class (read-only Calendar and zen) shows the note and an Open button for its file, which opens in the viewer. Files added later join at the end; a class whose file was deleted shows "File not found". Stored on the block in `blocks.json` as `note?` and `folder?` (full paths, shared by every part of a split block), and the file of a class as `filePath` in `classes.json` (`shared/folders.ts`, `src/calendar/files.ts`); new files are put on classes when the Calendar opens; the original files are only read.
  *Done when:* a folder of 5 files pinned to a weekly block puts one file on each of the next 5 classes, in order; clicking one of them in the read-only Calendar shows the note and Open opens that file in the viewer; deleting a file in Explorer shows "File not found" on its class; pins and notes survive a restart; the files in the folder are unchanged.

- [ ] **Pinned folders: your files, your order, your classes**
  Pinning a folder opens a Files dialog (also opened later with Files… on the Folder row): the folder's files as a list grouped by class ("Class 1 · Fri 20 Nov", "Class 2 · Fri 27 Nov"…). Untick a file to leave it out, drag files to reorder them or into another class's group, and "Files per class" (1 by default) regroups them quickly. "Starts on" picks the class that gets the first files from the block's next classes. Saving puts them on the classes; files added to the folder later join at the end, as many per class as set. In the block dialog opened from a class, a Files row shows that class's files with × to take one off and "Add from the folder…" to add another; the other classes stay as they are. Clicking a class lists each of its files with its own Open. Stored on the block as `folderStart?` (date), `perClass?` and `leftOut?: string[]` (a file taken off a class by hand is left out too), and on a class as `files?: string[]` (an older `filePath` becomes a list of one) (`FolderFilesDialog.tsx`, `shared/folders.ts`).
  *Done when:* pinning a folder of 6 files with one left out, the last dragged to first, 2 per class and Starts on the third class puts the 5 files two by two on the third, fourth and fifth class in that order; a class with two files shows both in its details and each opens; taking one file off a class leaves the others unchanged; a new file in the folder joins after the last class with files; the files on disk are unchanged.

- [ ] **Custom dates**
  Repeats gets a fifth choice, Custom: a month calendar in the app's style (Monday first, arrows to change month, today ringed, past days faint) where clicking a day adds or removes it; the picked dates are listed beside it as chips with ×, with a count ("6 classes"). A custom block has a class on each picked date at its From–To time; moving one class moves only that date, and a "from now on" move shifts every picked date from then on. Stored as the schedule `{ kind: dates, dates: string[] }` in `blocks.json`, carried in plan files.
  *Done when:* Custom with 6 picked dates in two months shows 6 classes on exactly those dates and nowhere else; removing a chip removes that class; dragging one class to another day moves only that one; after a restart and a plan export/import the 6 dates are there.

- [ ] **Several main folders, with names and an eye on each tile**
  Home lists every main folder as its own section (as now: "Folder: ••••" with the eye that shows where it is), each with Change… and Remove; Add a folder… under the last one adds another (picker or drag and drop). Remove only takes it off the list, its files stay. Each category tile gets an eye that hides its name (shown as dots, on the tile, the category title and the viewer's back button) and a Rename… that sets the name shown in the app; an empty name brings back the real one. The real folders and files are never renamed. Every main folder has its own "My notes" next to it; the viewer, notes, export, watching for new files and Reset everything work for all of them. A pinned folder can come from any main folder. Stored in `settings.json` as `mainFolders: string[]` (an older `mainFolder` becomes the first), `folderNames: Record<path, string>` and `hiddenNames: string[]`; pinned folders and class files are kept as full paths (older ones, from the main folder on, are read against the first main folder). Main folders side by side share one "My notes" (two files with the same category, folder and name would share their notes). A folder already on Home, inside one or holding one can't be added.
  *Done when:* adding a second folder shows its tiles in a section of its own, and after a restart both are there; a file in the second folder opens, takes notes and exports to the "My notes" next to that folder; the eye on a tile turns its name to dots and back, and it stays after a restart; Rename… "Maths" on a tile shows Maths on the tile and in the category title while the folder in Explorer keeps its name; Remove takes the folder off Home and nothing on disk changes; a folder of the second main folder can be pinned to a block and its classes open their files.

- [x] **Folders inside a category as tiles** A category shows one level at a time: its folders as tiles you click into, a path bar, and Back/Esc one level up (`listFolder` in `electron/files.ts`).

- [ ] **Links on classes (a Zoom meeting and the like)**
  Under "Topic of this class" the block dialog gets two fields: "What it says" (such as "Join Zoom") and "Your link" (must start with http:// or https://). The "Repeat for" count works for them as it does for the topic: the link goes on this class and the next N. A class with a link shows a small link mark on its block; clicking the class (read-only Calendar and zen) shows a button with the "What it says" text (the address when empty), which opens the link in the default browser. Nothing opens without that click. Stored as `link?: { label, url }` on the class in `classes.json`, and carried in plan files like topics.
  *Done when:* "Join Zoom" + a https link with Repeat for = 3 puts the link on 4 classes and on no others; clicking one of them in the read-only Calendar and pressing Join Zoom opens the meeting in the browser; the same works in zen; a link without http(s):// can't be saved; links survive a restart and a plan export/import.
