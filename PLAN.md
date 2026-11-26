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
- [x] **Zen view and scenes; starter sets and presets** Pixel-art scenes, nights, mirroring, theme follows the scene, real moon (`shared/zen.ts`, `src/calendar/pixel/`); starter sets, presets files, Select tool (`shared/presets.ts`).
- [x] **Block details and pinned folders** Note, pinned folder whose files go on the next blocks, Files dialog (`shared/folders.ts`, `FolderFilesDialog.tsx`); custom dates (`DatesPicker`); links with Repeat for (`link` in `classes.json`).
- [x] **Folders** Folders inside a category as tiles, several main folders with names and eyes, search and sort (`shared/fileSort.ts`), one app folder for notes and import/export.
- [x] **Hide days off** A switch that leaves the days off out of the Week view (`hideDaysOff`).
- [x] **Time per block** Planned and actual time per block by day, week or month, from Calendar and Zen (`shared/timeSpent.ts`, `TimeDialog.tsx`).
- [x] **Block parts: Repeats for the whole block, delete choices** Repeats, drags and deletes work on every part of a block (`shared/series.ts`).
- [x] **All settings in one file** Export everything, import it whole or by part (`shared/backup.ts`).
- [x] **Reset everything: pick which app folders go** Tick boxes for the three app folders (`resetFoldersToRemove`).
- [x] **Theme follows the document** In the viewer, the app wears the open file's colours, and Save colours as theme keeps them (`shared/docTheme.ts`).
- [x] **Reopen where I left off, Done ticks the block** The last file reopens where left; Done at its end ticks its block.
- [x] **Late ticks and a Did line; Select with Ctrl and Shift** An over block's circle offers Done as planned, at other times or Didn't happen, with a Did line; Ctrl and Shift select (`lateClass`, `DidTimes.tsx`).
- [x] **Shows as a break, spread before, delete all times** A block inside a longer one can show as a band in it and leave Time per block; Spread before; delete one or all times (`showsAsBreak`, `spreadFrom`).
- [x] **Same note, topic, link and folder for every block of a name** A tick box in the block dialog shares them across separately made blocks of one name; one run of files (`byName`, `sharedDetails`).
- [x] **12-hour or 24-hour time** Settings → Calendar → Time; every time shown and typed follows it (`timeFormat`, `shared/clock.ts`, `TimeInput.tsx`).
- [x] **My time zone** Live on a chosen time zone; now, today and ticks follow it, blocks keep their times (`timeZone`, `ZonePicker.tsx`).
- [x] **Week starts on any day** Any of the seven days starts the Week grid, month calendars, Time per block and moves from now on (`weekStart`).
- [x] **Month view** Weeks of days listing key dates and blocks as coloured chips, "+N more", a click opens the week (`MonthView.tsx`).
- [x] **Year view and Overview tiles** Twelve months of day cells with block dashes, key dates and today; click opens the week; stat tiles under it (`shared/year.ts`, `YearView.tsx`).

- [x] **Shift hides panels** Lone Shift presses hide the Week or Zen view's parts step by step, up to almost full screen; right-click picks what the second press hides, None included, in Week and Zen; Z switches Week and Zen (`shared/focus.ts`, `zenShiftHides`, `weekShiftHides`, `zenWeek`).

## To do / known issues
Reported, not fixed yet. Fix only when asked; each fix is its own commit, and a fixed item moves to `docs/history/plan-steps.md`.
- (none)
