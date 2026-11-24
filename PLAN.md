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
- [x] **2.1 Test-mode toolbar** Floats over the document and fades when the mouse is idle.
- [x] **2.2 Pen** Colours and 3 sizes, strokes in page coordinates; Space + drag moves the page.
- [x] **2.3 Highlighter** Snaps to selected PDF text, or freehand on images and scans, multiply blend.
- [x] **2.4 Text box** Place, type, move, edit, with colours and 3 sizes.
- [x] **2.4b Windows installer** `npm run dist` builds the NSIS installer (pause ESET first); unsigned.
- [x] **2.5 Eraser** Removes whole marks by click or drag, 3 sizes.
- [x] **2.6 Undo / redo** Ctrl+Z / Ctrl+Y and toolbar buttons, up to 200 steps per open file.
- [x] **2.7 Save as copy in "My notes"** Next to the main folder (never inside it), mirroring its folders.
- [x] **2.8 Notes index, "notes" entries** Marks stay editable; leaving with unsaved marks asks Save / Discard / Cancel.
- [x] **2.9 Edit marks** Select a mark to recolour, move or delete it, with undo.
- [x] **2.10 Notes as a light layer** `<file>.marks.json`; an export icon merges them into a copy, an eye hides them.

## Phase 3 — Calendar and goal
- [x] **3.1–3.7 Calendar basics** Weekly grid, time blocks and presets, one-time blocks, schedules and days off, topics, started/done circles.
- [x] **3.8 Goals** Dated goals with high priority, countdown pills, schedules ending at a goal.
- [x] **3.8b–3.8g** View and edit modes, accent follows the palette, every few weeks, move modes (`applyMove`), goals on the calendar.
- [x] **3.11 Stat pill on Home** Days-left pill for the nearest goal opens the Calendar.
- [x] **3.12 Notifications** 5 minutes before a tickable block while the app is open.
- [x] **3.12b–c** Calendar start date; plan file export/import (`shared/plan.ts`).

**MVP from SPEC.md is reached here.**

## Phase 4 — Settings and appearance
- [x] **4.1–4.2** Settings dialog with interface size; editable keyboard shortcuts with Swap (`shared/shortcuts.ts`).
- [x] **4.3–4.5** Theme engine (`shared/theme.ts`), bundled fonts, Appearance dialog with theme served before first paint.
- [x] **4.6 Day themes** Koi, Forest, Mountains and time of day on the sun clock (`shared/sun.ts`); theme import/export.
- [x] **4.7 First-use tours** (`src/tour/`, `toursSeen`), Show again in Settings.
- [x] **4.8–4.9** Goals file (`shared/goals.ts`); Clear all goals; Reset everything (`electron/reset.ts`).

## Phase 5 — Packaging
- [x] **5.1 Final installer** Version 1.0.0 with the bandicroc icon; installs over an older version and keeps all data.

## Calendar: block dialog and repeats
- [x] **Block dialog in folding sections** This block, Time, Details, Links and files (`DialogSection.tsx`).
- [x] **Every day, several times a day, typed length** (`withDayTimes` in `shared/blocks.ts`, `LengthInput.tsx`).
- [x] **A web link on every block** (`blockLinkOn` in `shared/classes.ts`); a block's own link wins.
- [x] **Blocks finished early** (`doneEarlyAt`, `DoneEarlyTail.tsx`), in Week and zen.
- [x] **Breaks inside a block** (`breaksIn` in `shared/blocks.ts`, `BreakBands.tsx`).

## Homework worksheets
- [x] **Word files in the folders** Listed and opened read-only (`DocxViewer.tsx`).
- [x] **Fill in a worksheet** Saved as "<my name> <file>.docx" in "My notes" (`shared/docx.ts`, `src/viewer/worksheet.ts`).
- [x] **Marks on a worksheet** Highlights and text colours inside the Word copy (`src/viewer/fillTools.ts`).
- [x] **Homework as a goal with its file** (`useGoalFile` in `src/calendar/files.ts`).

## Extras
Not part of the MVP. Picked up only when asked for.
- [x] **Zen view, pixel-art scenes, balmy nights, mirrored scenes, theme follows the zen scene, real moon** (`shared/zen.ts`, `src/calendar/pixel/`, `shared/moon.ts`).
- [x] **Starter sets and a neater preset bar** First open asks "I'm…" and fills the PRESETS section; presets files; plan import offers the plan's new presets (`shared/presets.ts`).
- [x] **Fuller starter sets, Select tool** (`BulkPresetDialog.tsx`).
- [x] **Block details: note and pinned folder** A block's note, and a pinned folder whose files go on its next blocks (`shared/folders.ts`, `src/calendar/files.ts`).
- [x] **Pinned folders: your files, your order, your classes** Files dialog to leave out, reorder, group and start files, Start over, and folder changes followed live (`FolderFilesDialog.tsx`, `shared/folders.ts`).
- [x] **Custom dates** Repeats → Custom: dates picked in a month calendar (`{ kind: dates }` schedule, `DatesPicker`).
- [x] **Folders inside a category as tiles** (`listFolder` in `electron/files.ts`).
- [x] **Several main folders, with names and an eye on each tile** One section per main folder, tile names set in the app or hidden, files right in a main folder as one tile (`mainFolders`, `folderNames`, `hiddenNames`).
- [x] **Links on classes (a Zoom meeting and the like)** What it says and Your link on a block, with Repeat for, opened in the browser from the Calendar and Zen (`link` in `classes.json`).
- [x] **Search and sort in a folder** A search box (Ctrl+F) and Sort by name, date added or modified, type or size on the Category screen (`shared/fileSort.ts`).
- [x] **App folder: notes and import/export in one place** One "Bandicroc Projector" folder, placed where I choose, holds My notes and the import/export folders.
- [x] **Hide days off** A switch that leaves the days off out of the Week view (`hideDaysOff`).
- [ ] **Time per block** Planned and actual time per block by day, week or month, from Calendar and Zen (`shared/timeSpent.ts`, `TimeDialog.tsx`).
- [ ] **Block parts: Repeats for the whole block, delete choices** Repeats, drags and deletes work on every part of a block (`shared/series.ts`).
- [ ] **All settings in one file** Export everything, import it whole or by part (`shared/backup.ts`).
- [ ] **Reset everything: pick which app folders go** Tick boxes for the three app folders (`resetFoldersToRemove`).
- [ ] **Theme follows the document** In the viewer, the app wears the open file's colours, and Save colours as theme keeps them (`shared/docTheme.ts`).
- [ ] **Reopen where I left off, Done ticks the block** The last file reopens where left; Done at its end ticks its block.
- [ ] **Late ticks and a Did line; Select with Ctrl and Shift** Built; checks to do.
- [ ] **Shows as a break, spread before, delete all times** Built; checks to do.

## To do / known issues
Reported, not fixed yet. Fix only when asked; each fix is its own commit, and a fixed item moves to `docs/history/plan-steps.md`.
- (none)
