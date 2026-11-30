# Architecture

Tech stack, code layout and the exact data file formats. Read when adding a module, a data field or a dependency. Keep it current: a new data field or folder is added here in the same commit.

## Tech stack

| Part | Choice | Why |
|---|---|---|
| App shell | **Electron** + **electron-vite** | Windows desktop app built with web tech; only needs Node.js to build (no Rust/C# toolchain). Gives real file system access, folder watching, native folder picker. |
| UI | **React** + **TypeScript** | Component model fits the screen list; types catch mistakes early. |
| Styling | Plain CSS with CSS variables | VISUALS.md is written as CSS tokens; no framework needed. |
| PDF viewing | **pdfjs-dist** (Mozilla pdf.js) | Same engine as Firefox; renders pages lazily and has a selectable text layer. |
| Word viewing | **docx-preview** (with JSZip) | Lays out a `.docx` as pages in the app, read-only; nothing in the file is loaded or run. |
| Saving annotated PDFs | **pdf-lib** | Writes a new PDF copy with the marks drawn in; never touches the original. |
| Drawing | HTML canvas per page, strokes stored as vector data (in page coordinates) | Marks stay sharp and aligned at every zoom level; undo/redo is just a list. |
| Data storage | JSON files in `%APPDATA%\BandicrocProjector\` | Data is tiny (settings, blocks, goals, index). Readable, easy to back up. No database. |
| Tests | **Vitest** (logic: theme maths, dates, index) + **Playwright for Electron** (a few click-through tests) | |
| Installer | **electron-builder** (NSIS `.exe` installer) | Start-menu shortcut, normal uninstall. |
| Fonts | `@fontsource/*` woff2 files copied into the app | Bundled locally, works offline. All are OFL-licensed. |

## App structure

```
/electron
  popouts.ts       files in windows of their own: opens them (`?popout=<id>`), keeps `popouts` (place, size, pin), shows the main window its drop area while one is moved over the tab row (top 44px, `dock:hover`) and, when let go there, asks that window to go back (`popout:dock-request`, which asks about unsaved work, then `tab:dock`), draws the ghost outline window that follows the mouse while a tab is dragged off the row (`ghost:show`/`ghost:hide`, frameless, transparent, ignores the mouse), keeps them on a screen, brings one forward when its file is opened again (`popout:focus`), closes them (and any ghost) once the main window is really closed (`closed`, as `close` can still be cancelled); main.ts sends `settings:changed` (the patch) and `themes:changed` to every other window
  main.ts          window, menu, IPC handlers; Ctrl+W and Ctrl+F4 go to the UI as `tab:close` while a file tab is on screen (`tab:shown`)
  preload.ts       safe bridge: exposes only the functions the UI needs
  files.ts         scan main folder, watch for changes, list PDF/PNG/JPG/DOCX only
  store.ts         read/write JSON data files (atomic write: temp file + rename)
  notes.ts         where notes, exports and filled-in worksheets go in the app folder; save them, keep the index
  appFolder.ts     the app folder ("Bandicroc Projector"): where it is, each main folder's name in it, moving it, moving old "My notes" in
  exportFolder.ts  where plan, presets, goals, theme and all-settings files start (their own folder in Import-export settings)
  backup.ts        the all-settings file: export, pick, bring in the ticked parts and restart
  snip.ts          the snip key (`globalShortcut`, only while the app runs): captures every screen (`desktopCapturer`), the dimmed overlay windows (a data: page with snipPreload.ts as its only bridge, `snip:done`/`snip:cancel`), cuts the box, saves it in Screenshots and writes picture + path to the clipboard; sends `snip:saved` (the path) to every window
/src (UI, React)
  app/             routing between screens and file tabs (every tab's viewer stays mounted, hidden ones `visibility: hidden` and inert), global keyboard shortcuts; Solo.tsx: a file's own window (main.tsx shows it for `?popout`); pane.ts: which tab is on screen, so hidden viewers hear no keys and can bring themselves forward; dayClock.ts: the dev Test time and date (tickStamp stamps ticks with it), chime.ts: the notification sound
  calendar/        Week (WeekGrid, WeekBlock), Month, Year and Zen views, the block, key date, files and time dialogs, presets and starter sets; PassedNet.tsx: the passed-time net over the grid and blocks; useOpenOnDouble.ts: a click opens a block's details, a double-click its link or first file; pixel/ and aero/: the zen scenes
  screens/         FirstRun, Home, Category, Viewer, Calendar
  dialogs/         Settings, Appearance
  viewer/          PdfViewer, ImageViewer, DocxViewer, zoom/pan, page virtualisation; answerRoom.ts: a worksheet box's empty lines (Grow off uses them up); resume.tsx: reopening at the same place and Done at the end; docColors.ts: reads a file's colours (PDF and image pages drawn 600px wide, a Word file's laid-out areas and text) for shared/docTheme.ts
  annotate/        tools (pen, highlighter, text, eraser), history (undo/redo), toolbar
  theme/           fallback tokens, bundled font faces (the theme engine is shared/theme.ts)
  components/      Button, Card, Pill, Tabs, TabStrip (the file tabs), Dialog, Tooltip, Toast, Spinner...; TimeInput (typed time box in 12- or 24-hour time), ZonePicker (time zone search)
/shared            types used by both sides (Settings, Goal, NoteIndexEntry)
  series.ts        a block and the parts it was split into: a new Repeats from a week on, deleting from a date on
  fileDone.ts      the day's block a file belongs to (Done at the end of a file), and ticking it done
  backup.ts        the all-settings file format and what each part brings in
  finish.ts        a theme's finish: the extra gloss CSS of the Aero theme
  aeroZen.ts       the Aero theme's zen colours through the day (its scenes are in src/calendar/aero/)
  timeSpent.ts     planned and actual time per name of block over a day, week or month (countedClasses: the blocks as it counts them)
  year.ts          the Year view: months, each day's blocks as dashes, and the overview tiles' facts
  fileSort.ts      the Category screen's search (every word, any order, no case or accents) and file order
  snip.ts          snip names ("<file>.MM.DD.YY.png", then " (2)"), the box in captured pixels, the snip key as an accelerator (Ctrl or Alt, not both)
  clock.ts         how the app tells the time, set from settings in each process (applyClock): 12/24-hour labels (timeLabel, hourLabel), the time zone's clock (clockNow, wallDate: Dates whose local fields are that zone's clock; instantAt for stored ticks) and the first day of the week (weekdayOrder; weekPlace/weekdayAt in week.ts)
/tests             vitest + playwright
```

The UI never touches the disk directly. It asks the main process through a small, fixed set of functions (list folder, read file, save note copy, load/save data). The "save note copy" function refuses any path outside the app folder's notes folders, so originals can't be overwritten even by a bug in the UI.

Running from the project, the `BANDICROC_DATA_DIR` environment variable points the app at a test data folder instead.

Data files in `%APPDATA%\BandicrocProjector\` (before the rename to Bandicroc Projector this was `%APPDATA%\ClassMaterials\`; on first start, if only the old folder exists, its `settings.json` is moved over):
- `settings.json` — main folders (`mainFolders`), names set in the app (`folderNames`, by path), hidden names (`hiddenNames`), mode (`themeMode`), theme (`themeId`), UI scale, shortcuts, calendar view (`calendarView`: `'week'`, `'zen'`, `'month'` or `'year'`), file order on the Category screen (`fileSort`: `by` name, added, modified, type or size, and `desc`; default name A to Z), worksheet boxes grow (`fillGrows`, default off), dev mode (`devMode`, the Test time panel, default off), theme follows the document (`docTheme`, default off), block text in the panel colour (`blockTextPanel`, default off), Aero glass and gloss on every theme (`aeroGloss`, default off), Aero zen scenes (`aeroZen`, default on), the screen the app was on when no tab was (`lastScreen`: home, calendar, empty, or category with its path and folder), files marked done (`doneFiles`: lower-case path to the day, YYYY-MM-DD), images turned on screen (`imageRotation`: lower-case path to 90, 180 or 270; straight ones left out; `src/viewer/rotation.ts`), files in windows of their own (`popouts`: as a tab, plus id, `pinned`, `bounds`), the open file tabs (`openTabs`: `tabs`, each with path, notes, where Back goes, the day's block it was opened from, how far down 0–1; `active`, the index of the tab on screen or null; a tab goes once closed or Done; an older `lastOpen` becomes the one tab), zen scene, zoom, nights and mirroring (`zenScene`, `zenZoom`, `zenNights`, `zenFlip`), what the second Shift press hides in zen (`zenShiftHides`: `'clock'`, `'panel'`, `'both'` or `'none'`, default both) and in the Week (`weekShiftHides`: `'title'`, `'pills'`, `'both'` or `'none'`, default both; the levels are in `shared/focus.ts`, the key in `useShiftTap`, `src/app/keys.ts`), breathing seconds (`breath`), latitude (`latitude`), tours already seen (`toursSeen`), my name for filled-in worksheets (`ownerName`), calendar time range, calendar start date (`calendarBeginsOn`), days off, whether the Week leaves them out (`hideDaysOff`), 12- or 24-hour time (`timeFormat`: `'24h'` or `'12h'`, default 24h), the time zone the calendar lives on (`timeZone`: an IANA name such as `America/New_York`, null for the PC's own; unknown names fall back to null), the first day of the week (`weekStart`: `'monday'` to `'sunday'`, any of the seven, default Monday; stored weekdays always count from Monday), block palette, notifications on/off, break notifications on/off (`breakNotifications`), the app's own chime with each notification (`notificationSound`, default on; played by the window from the `reminder:chime` message, `src/app/chime.ts`), per kind (plan, presets, goals, themes, backup) the folder a file was last saved to (`exportFolders`, that kind's folder in Import-export settings until then: Plans, Presets, Goals, Themes, All settings; importing doesn't change it), where a filled-in worksheet was last sent on (`notesExportFolder`, Import-export notes until then), the app folder (`appFolder`, null for `Documents\Bandicroc Projector`) and each main folder's folder name in it (`notesNames`), where the window was last time (`windowState`: x, y, width, height, maximized; `shared/windowState.ts`)
- `move-problem.json` — the last 10 drags that would have lost a block (the move, its cut, and the blocks and classes before it), kept to find out why; nothing reads it
- `themes.json` — `Theme[]` (`shared/theme.ts`; `overlay` is `dark`, `light` or `auto`; an older file's extra keys under `night` are ignored; optional `finish`: `flat` or `gloss`, `shared/finish.ts`): your own themes, and edited built-ins under the built-in's id (one with the built-in's four colours takes any exact colour it lacks from the built-in)
- `notes-index.json` — `{ originalPath, copyPath, lastEdited }[]`; a Word worksheet's entry points at its filled-in copy
- `lessons.json` — from the lessons list, which was removed after 3.7. The app no longer reads it, and an existing file is left where it is
- `blocks.json` — `{ blocks, presets }`: time blocks `{ id, title, emoji, color, weekday, start, end, date?, series?, countsAsLesson?, asBreak?, note?, link?, topic?, folder?, folderStart?, perClass?, leftOut?, group?, part?, breaks?, order?, byName? }[]` (minutes from midnight; `date` only on one-time blocks; `link` is `{ label, url, from }`, the "Every block" web link shown on every class from `from` on unless the class has its own, shared by every part of a split block; `topic` is `{ text, from }`, the "Every block" topic shown on every class from `from` on unless the class has its own topic or files (`blockTopicOn`); `schedule?` is `{ kind: weekdays, weekdays, from?, until?, untilGoal? }` or `{ kind: every, days, from, until?, untilGoal? }` or `{ kind: weeks, weeks, from, until?, untilGoal?, gaps? }`, with `gaps` as `{ after, weeks }[]`, `breaks` as `{ title, start, minutes }[]` (start in minutes after the block starts), `byName` true when every block of its name shares its note, link and pinned folder (one run of files across them), where `untilGoal` is a goal's id, and `until` and `untilStart` are kept at its date and start) all presets `{ id, title, emoji, color, minutes, countsAsLesson?, asBreak? }[]` (`asBreak`: shows as a break inside a longer block; a block's own wins over its preset's), and `presetsReady` once a starter set was picked (a file from before starter sets gets the old built-in presets, `LEGACY_PRESETS`)
- `classes.json` — what's set on one class of a block, under the date its schedule gave it: `{ blockId, date, cancelled?, removed? (deleted on its own: hidden, and cancelled too), movedTo?: { date, start, end }, topic?, link?: { label, url }, files?, startedAt?, doneAt? }[]`. A one-time block's entry has `once` as its date, because its real date changes when it's dragged. A class with nothing set has no entry
- `goals.json` — key dates (on screen "Key dates"; in code, files and plan files still "goals", so older files keep working): `{ id, title, date, highPriority, start?, end?, file? }[]` (minutes from midnight; `file` is a full path)

All-settings file (`shared/backup.ts`): `{ kind: 'bandicroc-backup', version: 1, settings, themes, plan }`, where `settings` is every setting except the window place and the last export folders, `themes` is `themes.json` and `plan` is a whole plan file with goals. It is brought in by part: Appearance (themes and look settings), Keyboard shortcuts, Calendar (the plan without goals), Goals, Folders (main folders, tile names and eyes, app folder, `notesNames`), Other (my name, notifications, tours seen). A setting of the wrong shape is dropped; main folders not on the PC and an app folder that isn't there are left out.
