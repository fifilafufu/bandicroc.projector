# Build plan

Work through the steps in order. Tick a box (`- [x]`) only when every "done when" check passes; each finished step is its own git commit.
A finished step keeps one sentence here (full notes in `docs/history/plan-steps.md`). An open step keeps one line here; its full notes and "done when" checks are in `docs/in-progress.md`.

Stack: Electron + electron-vite, React + TypeScript, plain CSS variables, pdf.js, docx-preview, pdf-lib, Vitest + Playwright, electron-builder (NSIS). Code layout and data file formats: `docs/architecture.md`.
The UI never touches the disk directly: it asks the main process through a small fixed set of functions, and "save note copy" refuses any path outside "My notes".

## Phase 0 — Skeleton
- [x] **0.1 Project scaffold** Electron + Vite + React + TypeScript scaffold; `npm run dev` and `npm test` work.
- [x] **0.2 Base look: Classic dark/light tokens** Classic dark/light colours as CSS variables following Windows, no white flash on start, UI chrome not selectable.

## Phase 1 — Folder browser + viewer
- [x] **1.1 Settings storage** `settings.json` in `%APPDATA%\BandicrocProjector\`, read and written safely (temp file + rename).
- [x] **1.2 First-run screen** Picks the main folder by button or drag and drop, and remembers it.
- [x] **1.2b Desktop shortcut** `npm run shortcut` makes the "Bandicroc Projector (dev)" desktop shortcut to the built app (`npm run build` first).
- [x] **1.3 Home: category tiles** One live tile per subfolder with its file count; the folder path hidden behind an eye.
- [x] **1.4 Category screen** Lists supported files (list or grid), served read-only through `cm-file://`.
- [x] **1.5 Live folder updates** Added, removed and renamed files show within 2 seconds.
- [x] **1.6 Image viewer** Fit, zoom 25–400% at the mouse, pan, keys and a fading toolbar.
- [x] **1.7 PDF viewer** pdf.js with lazy pages, selectable text, zoom, page jump, bundled fonts/CMaps.
- [x] **1.7b Page thumbnails sidebar** Drawn lazily, show/hide remembered.

## Phase 2 — Test mode (annotations)
- [x] **2.1–2.6 Notes-mode tools** Fading toolbar; pen, highlighter (snaps to PDF text), text box and eraser with colours and sizes; undo/redo up to 200 steps.
- [x] **2.4b Windows installer** `npm run dist` builds the NSIS installer (pause ESET first); unsigned.
- [x] **2.7–2.10 Notes saved** In "My notes" (never inside a main folder) as `<file>.marks.json`, editable; edit marks; export merges them into a copy; an eye hides them.

## Phase 3 — Calendar and goal
- [x] **3.1–3.7 Calendar basics** Weekly grid, time blocks and presets, one-time blocks, schedules and days off, topics, started/done circles.
- [x] **3.8 Goals** Dated goals with high priority, countdown pills, schedules ending at a goal.
- [x] **3.8b–3.8g** View and edit modes, accent follows the palette, every few weeks, move modes (`applyMove`), goals on the calendar.
- [x] **3.11 Stat pill on Home** Days-left pill for the nearest goal opens the Calendar.
- [x] **3.12 Notifications** 5 minutes before a tickable block while the app is open.
- [x] **3.12b–c** Calendar start date; plan file export/import (`shared/plan.ts`).

**MVP from SPEC.md is reached here.**

## Phase 4 — Settings and appearance
- [x] **4.1–4.5** Settings with interface size, editable shortcuts (`shared/shortcuts.ts`); theme engine (`shared/theme.ts`), fonts, Appearance.
- [x] **4.6–4.9** Day themes on the sun clock (`shared/sun.ts`), tours (`src/tour/`), goals file (`shared/goals.ts`), Reset everything.

## Phase 5 — Packaging
- [x] **5.1 Final installer** Version 1.0.0 with the bandicroc icon; installs over an older version and keeps all data.

## Calendar: block dialog and repeats
- [x] **Block dialog, repeats and links** Folding sections (`DialogSection.tsx`); every day, several times a day, typed length (`withDayTimes`, `LengthInput.tsx`); a web link on every block (`blockLinkOn`).
- [x] **Finished early and breaks** Blocks finished early (`doneEarlyAt`, `DoneEarlyTail.tsx`); breaks inside a block (`breaksIn`, `BreakBands.tsx`).

## Homework worksheets
- [x] **Word worksheets** Listed and opened (`DocxViewer.tsx`), filled in as "<my name> <file>.docx" in "My notes" (`shared/docx.ts`, `src/viewer/worksheet.ts`) with highlights and text colours (`src/viewer/fillTools.ts`); homework as a key date with its file (`useGoalFile`).

## Calendar: days as rows
Asked for before the homework steps; full notes in `docs/in-progress.md`.
- [ ] **W.1 Days as rows** A Week layout setting: each day a row, the hours running left to right; viewing and editing both work.

## Homework: answer sheets and snips
- [x] **H.1–H.5 Snips and answer sheets** A snip key over any program saves a box to Screenshots, copies it and shows a pop-up to drag it onto an upload page (`electron/snip.ts`); answer sheets typed in the app (`shared/answerSheet.ts`) with a camera per part; Sign my work (`signWork`).

## Homework: checking tests
Full notes in `docs/in-progress.md`.
- [ ] **C.1 Check mode** A test opens beside its answer key, each Zadanie scored with 0–N buttons into a total, kept with past tries.

## Architecture: data safety and growth
Fixes for the bottlenecks in `ARCHITECTURE.md`; notes in `docs/in-progress.md`.
- [ ] **D.1 Main process owns calendar data** One copy in main, windows send patches of changed records (`calendarStore.ts`, `shared/calendarPatch.ts`).
- [ ] **D.2 Growth test** Three years of history within a time budget.
- [ ] **D.3 Lighter saves** A write queue per file, newest save only, compact calendar files.
- [ ] **D.4 Settings split** Preferences, session and per-file state apart; dead entries pruned.
- [ ] **D.5 Reminders from memory** Timer to the next due block, no disk polling.
- [ ] **D.6 Versions and backups** Numbered migrations; daily copy, last 7 kept.
- [ ] **D.7 Sleeping tabs** Idle tabs drop their document, keep place and unsaved work.
- [ ] **D.8 Export in a worker** Notes export off the UI thread.

## Extras
Not part of the MVP. Picked up only when asked for.
- [x] **Zen view and scenes; starter sets and presets** Pixel-art scenes, nights, mirroring, theme follows the scene, real moon (`shared/zen.ts`, `src/calendar/pixel/`); starter sets, presets files, Select tool (`shared/presets.ts`).
- [x] **Block details and pinned folders** Note, pinned folder whose files go on the next blocks, Files dialog (`shared/folders.ts`, `FolderFilesDialog.tsx`); custom dates (`DatesPicker`); links with Repeat for (`link` in `classes.json`).
- [x] **Folders** Folders inside a category as tiles, several main folders with names and eyes, search and sort (`shared/fileSort.ts`), one app folder for notes and import/export.
- [x] **Hide days off; Time per block** Days off left out of the Week (`hideDaysOff`); planned and actual time per block (`shared/timeSpent.ts`, `TimeDialog.tsx`).
- [x] **Block parts: Repeats for the whole block, delete choices** Repeats, drags and deletes work on every part of a block (`shared/series.ts`).
- [x] **All settings in one file** Export everything, import it whole or by part (`shared/backup.ts`).
- [x] **Reset everything: pick which app folders go** Tick boxes for the three app folders (`resetFoldersToRemove`).
- [x] **Theme follows the document** In the viewer, the app wears the open file's colours, and Save colours as theme keeps them (`shared/docTheme.ts`).
- [x] **Reopen where I left off, Done ticks the block** The last file reopens where left; Done at its end ticks its block.
- [x] **Late ticks and a Did line; Select with Ctrl and Shift** (`lateClass`, `DidTimes.tsx`).
- [x] **Shows as a break or guide, spread before, delete all times** (`showsAsBreak`, `spreadFrom`).
- [x] **Same note, topic, link and folder for every block of a name** (`byName`, `sharedDetails`).
- [x] **Time settings** 12- or 24-hour time (`timeFormat`, `shared/clock.ts`), my time zone (`timeZone`, `ZonePicker.tsx`), week starts on any day (`weekStart`).
- [x] **Month and Year views** Weeks of days with key dates and block chips (`MonthView.tsx`); the year as day cells with block dashes and overview tiles (`shared/year.ts`, `YearView.tsx`).
- [x] **File tabs** Browser-like tabs along the top, kept loaded, reordered or dragged out into pinned windows; the screen, tabs and windows reopen (`TabStrip.tsx`, `electron/popouts.ts`).
- [x] **PDF find and copy** Polish letters select whole (`textMerge.ts`), Ctrl+F (`pdfFind.ts`, `FindBar.tsx`), right-click Copy (`CopyMenu.tsx`).
- [x] **One page at a time; Zadanie** PDF 1 page mode (`pageZoom`, `pdfOnePage`); answer sheet headings Question or Zadanie (`answerWord`).
- [x] **Shift hides panels** Shift hides Week or Zen parts step by step, right-click picks the second step; Z switches Week and Zen (`shared/focus.ts`).

## To do / known issues
Reported, not fixed yet. Fix only when asked; each fix is its own commit, and a fixed item moves to `docs/history/plan-steps.md`.
- (none)
