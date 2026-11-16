# Build history

The full notes of every finished PLAN.md step, moved here so PLAN.md stays short. Read only when the details of an old step are needed.

## Phase 0 — Skeleton

- [x] **0.1 Project scaffold**
  Electron + Vite + React + TS project, `npm run dev` and `npm test` work.
  *Done when:* `npm run dev` opens a window with the app title in the top bar; `npm test` runs and passes one sample test.

- [x] **0.2 Base look: Classic dark/light tokens**
  Only the two Classic palettes, as CSS variables, following Windows light/dark. Base type (14px, tabular numbers), card and button styles. UI chrome not selectable.
  *Done when:* switching Windows *Settings → Colours → app mode* between Dark and Light changes the app colours while it is running; on start there's no white flash before the dark theme appears; dragging the mouse over the title doesn't select text.

## Phase 1 — Folder browser + viewer (first usable version)

- [x] **1.1 Settings storage**
  Read/write `settings.json` safely.
  *Done when:* `%APPDATA%\BandicrocProjector\settings.json` exists after first start; deleting it and restarting brings back the first-run screen instead of crashing.

- [x] **1.2 First-run screen**
  Folder picker button + dropzone for dragging a folder in.
  Built early (with a working Settings gear and a desktop shortcut, see 1.2b) so no button is a dead end.
  *Done when:* on a fresh start you can pick the folder either way; dropping a single file (not a folder) shows a clear message and doesn't continue; after picking, closing and reopening the app goes straight to Home without asking again.

- [x] **1.2b Desktop shortcut (added)**
  `Bandicroc Projector (dev)` shortcut on the desktop starts the built app. Recreate with `npm run shortcut`; run `npm run build` after code changes so it opens the latest version. Named "(dev)" so it sits next to the installed app's own "Bandicroc Projector" shortcut (2.4b), which opens the last installed version.
  *Done when:* double-clicking the desktop shortcut opens the app with no terminal window.

- [x] **1.3 Home: category tiles**
  One tile per subfolder (folder name = category name), with file count (including files in nested folders). Tiles update live (1.5).
  The main folder path (on Home, in Settings and in the "Folder not found" message) is hidden as dots until you click the eye button next to it, so it isn't visible when sharing the screen. It hides itself again when you leave Home or close Settings (added).
  *Done when:* your 4 subfolders appear as 4 tiles with correct names and PDF/PNG/JPG counts; renaming a subfolder in Explorer updates its tile; if the main folder is moved or deleted, Home shows "Folder not found" with a button to pick it again (no crash).

- [x] **1.4 Category screen: file list/grid**
  Lists only `.pdf`, `.png` and `.jpg`/`.jpeg` files, sorted by name, list/grid toggle. Folders inside a category are shown as sections (with a heading) listing their files; files directly in the category come first.
  Clicking a file opens a simple stand-in viewer (image fitted to the window, PDF in Chromium's built-in viewer) so nothing is a dead end; 1.6 and 1.7 replace it. Files are served to the UI only through a read-only `cm-file://` link that refuses anything outside the main folder or not PDF/PNG/JPG.
  *Done when:* a `.docx` or `.gif` in the folder doesn't appear; a folder inside a category shows as its own section with its files; folders with no PDF/PNG/JPG files are hidden; the toggle remembers list vs grid after restart; **from Home, any file is open in the viewer after exactly 2 clicks** (tile → file).

- [x] **1.5 Live folder updates**
  Watch the main folder for added/removed/renamed files.
  *Done when:* copying a new PDF into a subfolder makes it appear in the open category within 2 seconds, without restarting; deleting it removes it.

- [x] **1.6 Image viewer (PNG, JPG)**
  Fit-to-window by default, zoom (mouse wheel, +/− buttons, 25–400%), drag to pan (Shift+wheel pans sideways), back button. Also: Fit and 100% buttons, keys + − 0 1 and arrows, double-click to zoom in/out, floating toolbar that fades when the mouse is idle, refits when the window is resized, damaged images show a message.
  *Done when:* a large PNG or JPG (e.g. 4000×3000 px) opens fitted; zooming to 400% stays smooth and centres on the mouse; Esc or the back button returns to the category list at the same scroll position.

- [x] **1.7 PDF viewer**
  pdf.js with lazy page rendering (only visible pages + a few ahead), selectable text layer, same zoom controls, page number indicator.
  Opens portrait pages at fit-width (max 125%) and landscape slides fitted whole. Mouse wheel scrolls; Ctrl+wheel or + − zooms at the mouse (25–400%); 0 = Fit, 1 = 100%. Type a page number in the toolbar to jump. The PDF is read through a read-only `file:read` bridge (same checks as `cm-file://`); pdf.js fonts/CMaps/decoders are bundled so it works offline. Replaces the 1.4 stand-in (Chromium's PDF plugin is now off).
  *Done when:* **a 100-page PDF shows its first page in under 2 seconds**; scrolling from page 1 to 100 doesn't freeze; at 200% zoom text is sharp, not blurry; you can select text on a page and Ctrl+C copies it; a broken/locked PDF shows an error message instead of a blank screen.

- [x] **1.7b Page thumbnails sidebar (added)**
  Sidebar on the left of the PDF viewer with a small picture of every page (the Chromium stand-in from 1.4 had one). Show/hide button in the viewer toolbar; shown/hidden is remembered. Click a thumbnail to jump to that page; the current page is highlighted and kept in view. Thumbnails are drawn lazily (only ones scrolled into the sidebar), one at a time, after the main pages.
  *Done when:* hiding and showing the sidebar works and survives a restart; clicking a thumbnail jumps to that page; scrolling the document moves the highlight along; a 200-page PDF still shows its first page in under 2 seconds and scrolls without freezing with the sidebar open.

## Phase 2 — Test mode (annotations)

- [x] **2.1 Test-mode toolbar**
  Toggle button in the viewer opens the floating toolbar (overlay style from VISUALS.md). Fades + slides away when idle, back on mouse move.
  *Done when:* toolbar appears over the document; after ~3 s without moving the mouse it fades; moving the mouse brings it back; viewer still zooms/scrolls normally with test mode on.

- [x] **2.2 Pen**
  Freehand strokes, colour swatches and 3 sizes. Strokes stored in page coordinates. Test-mode toolbar has a "Scroll and select" tool (no drawing) next to the pen. Holding Space while drawing turns the mouse into a hand: drag moves the page (added).
  *Done when:* you can draw on a PNG or JPG and on several PDF pages; after zooming from 100% to 300% the strokes are still exactly on the same words; scrolling away and back keeps them; holding Space and dragging moves the page instead of drawing, and letting go of Space draws again.

- [x] **2.3 Highlighter**
  Two modes, picked automatically: on PDF pages with real text it snaps to the selected text (select text → highlight covers exactly those lines); on PNGs, JPGs and scanned PDF pages (no text layer) it's a freehand translucent marker. Drawn under the text so text stays readable.
  Own toolbar button with 5 light colours and 3 sizes (sizes are for the freehand marker); the pen keeps its own colour and size. While the highlighter is picked, selected PDF text already shows in the highlighter colour. Highlights are blended with "multiply", so dark text stays dark and overlapping highlights stay one even colour.
  *Done when:* on a text PDF, dragging over a sentence highlights exactly that sentence's lines; on a PNG or scanned page it draws a freehand translucent stroke; highlighted text stays readable; overlapping two highlights doesn't get darker in a messy way.

- [x] **2.4 Text box**
  Click to place, type, drag to move, double-click to edit, size + colour from the toolbar.
  Text tool in the test-mode toolbar with the pen colours and 3 sizes (Small / Medium / Large). Picking a colour or size while typing changes that box. Esc or a click elsewhere finishes typing; an emptied box is removed. Moving and editing only work with the text tool picked, so the pen can draw over boxes.
  *Done when:* you can add, edit and move a text box; it stays in place when zooming; typing in it doesn't trigger app shortcuts.

- [x] **2.4b Windows installer (moved up from 5.1)**
  `npm run dist` builds `release\Bandicroc Projector Setup <version>.exe` with electron-builder (NSIS). ESET Security blocks the build (it locks the freshly made uninstaller), so pause ESET or exclude `release\*` before running it. One double-click installs for the current user (no admin rights needed) and adds a Start-menu entry and a desktop shortcut. Not code-signed, so Windows SmartScreen shows "Windows protected your PC" the first time: *More info → Run anyway*. Uses the default Electron icon until the app has its own. Rebuild the installer to ship newer versions (see 5.1).
  *Done when:* running the `.exe` installer adds a Start-menu entry; the app starts in under 3 seconds on your laptop, keeps all data from the dev version, and uninstalls cleanly (data in `%APPDATA%` kept).

- [x] **2.5 Eraser**
  Click/drag over a stroke, highlight or text box removes that whole object.
  Eraser button in the test-mode toolbar with 3 sizes (Small / Medium / Large, no colours); the cursor is a ring the size of the eraser. A click removes only the topmost mark under it (text box, then pen stroke, then highlight), so clicking a pen line drawn over a highlight removes the line first. Dragging removes everything it passes over, so a large eraser clears a whole slide in a few swipes. A quick swipe still catches thin strokes. Hold Space to move the page.
  *Done when:* erasing removes exactly the touched object and nothing else.

- [x] **2.6 Undo / redo**
  Ctrl+Z / Ctrl+Y (and toolbar buttons) for every action, including erase and text edits.
  Ctrl+Shift+Z also redoes. One eraser drag is one step, however many marks it removed. Inside a text box being typed in, Ctrl+Z undoes the typing instead. Undo/redo buttons sit before the close button in the test-mode toolbar and grey out when there's nothing to undo or redo. Up to 200 steps per open file; leaving the file clears them (saving comes in 2.7/2.8).
  *Done when:* 20 actions can be undone one by one back to a clean page and all redone again.

- [x] **2.7 Save as copy in "My notes"**
  PNG → new PNG, JPG → new JPG, with marks flattened in. PDF → new PDF copy with marks drawn onto the pages. Saved to a `My notes` folder **next to** the main folder (sibling, not inside it), mirroring the structure: `<parent of main folder>\My notes\<category>\<sub-folder>\<same name>`. Replacing or re-downloading the class materials can't touch it. Toast "Saved to My notes".
  Text boxes in the PDF copy need an embedded font (bundled woff2/ttf via pdf-lib + fontkit): pdf-lib's built-in fonts can't write Polish letters (ą, ę, ł, ś…).
  Save button (and Ctrl+S) in the test-mode toolbar; Ctrl+S or Save while typing closes the text box first so its text is included. Text boxes now use bundled Inter (`@expo-google-fonts/inter`, OFL) on screen and in copies, so both look the same; PDF copies embed the whole font (~340 KB), because pdf-lib's subsetting garbles it. Highlights go into PDFs as one "multiply" transparency group, so overlaps stay even like on screen. The main process works out the copy's path itself (`electron/notes.ts`) and refuses anything outside "My notes" or a main folder that is a drive root. If the copy is open in another program, the toast says so.
  *Done when:* `My notes` is created next to the main folder, not inside it; **after saving, the original file is unchanged** — check with
  `Get-FileHash "<original file>"` before and after: the hash is identical; the copy opens in Edge / any PDF reader with all marks visible; saving twice overwrites the copy, never the original.

- [x] **2.8 Notes index, "notes" entries, continue editing**
  Record each copy in `notes-index.json`. In the category list a file with notes shows two entries side by side: the original on the left, its "notes" version on the right (changed from a marker plus an "Open my notes / Open original" question, so both are one click). Whether a file has notes is checked in the `My notes` folder itself, so a copy deleted in Explorer disappears from the list. Marks are re-editable (stored also as a small sidecar JSON next to the copy, `<copy name>.marks.json`): the notes entry opens the original with those marks on top. A copy without a sidecar (saved before this step) has its marks baked in: on first opening it's kept as a base page (`<copy name>.base.pdf/png/jpg` next to it), and new marks go on top of it and stay editable, while the baked-in ones can only be replaced by saving from the original (which removes the base page). Saving from the original when notes already exist asks first, because it replaces them. Unsaved changes warn before leaving the file or closing the app.
  *Done when:* annotated files show the notes entry next to the original; reopening a saved file lets you erase/undo marks made in an earlier session; leaving the viewer with unsaved marks asks "Save / Discard / Cancel".

- [x] **2.9 Edit marks (added)**
  New tool in the test-mode toolbar. Click a mark to select it (dashed outline): swatches change its colour, dragging moves it, Delete removes it, double-clicking a text box edits it. Works on pen strokes, highlights and text boxes, also ones reopened from notes. Each change is one undo step. Marks baked into an older copy are part of the page and can't be selected.
  *Done when:* on reopened notes you can recolour a highlight, move a highlight, a stroke and a text box, and delete a mark; undo reverses each one; saving and reopening keeps the changes.

- [x] **2.10 Notes as a light layer, export on demand (added, moved up from Extras)**
  Save now keeps only the marks layer (`<file name>.marks.json` in `My notes`, a few KB), not a full copy, so notes don't double the space a file takes. The notes entry shows that small size. An export icon on the far right of each notes pair ("Export PDF as notes", "Export PNG as notes"…) merges the marks with the file into `My notes`, replacing an earlier export; an export is a snapshot, so later edits need a new export. An eye button in the bottom toolbar hides and shows the notes. Notes are matched to the file by name and location. Older copies with baked-in marks keep their base page, so they don't shrink; opening one moves the copy to the base page instead of duplicating it. Three switchable layers were considered and left out until there's a clear need.
  *Done when:* saving notes on a file adds only a few KB and makes no full copy; the export icon makes a PDF/PNG/JPG with all marks in `My notes`, and exporting again replaces it; the eye hides every mark and brings them all back; the original is unchanged.

## Phase 3 — Calendar and goal

- [x] **3.1 Lessons data + list**
  Add / rename / delete lessons with a title and date; several lessons per day allowed. Stored in `lessons.json`.
  Calendar screen, opened with a big Calendar button on Home (above the tiles since 3.12). The form above the list adds a lesson and keeps its date, so several lessons of one day go quickly. Lessons are grouped by day, oldest first; each has an edit button (title and date) and a delete button.
  *Done when:* added lessons survive a restart; two lessons on the same day both show; deleting asks for confirmation.
  Removed after 3.7: the list and its form were too much clutter, so classes are marked on the blocks instead. The Calendar screen and its button on Home stay.

- [x] **3.2 Weekly calendar grid**
  At the top of the Calendar screen: Mon–Sun columns, one row per hour, today's column marked, and the current week shown. The time range is a setting on this screen (default 10:00–22:00) and is remembered. Empty time is free time. The range is picked with From and To lists above the grid, which only offer a valid range. In a narrow window the grid scrolls sideways inside its card. The card fills the window and the hours share its height (at least 32px each), so the whole range shows without scrolling; a longer range scrolls inside the grid under the day names.
  Added after 3.5: on the week with today in it, a line across all seven days shows the time right now, with the time in the hours column and a dot on today. It moves every minute and only shows inside the time range. Time that has passed is slightly darker, and classes that have ended are dimmed (in earlier weeks, all of them).
  *Done when:* the grid shows the current week with today marked; changing the range to 8:00–20:00 redraws it and survives a restart; it stays readable in a narrow window.

- [x] **3.3 Time blocks and presets**
  Click or drag on the grid to add a block; drag to move it, drag its edge to resize, click to edit its name, emoji and colour (colourful or muted), delete it. A block repeats every week by default. Presets add a ready block in one click: German 🥨, English ☕, Polish 🥟, History 🏛️, Art history 🎨, Geography 🌍, Maths 📐, Art time 🖌️, Weekly Art class 🖼️, Weekly vibecoding class 💻, Vibecoding ⌨️, Meal 🍎, Shower 🚿. Emojis avoid country flags, because Windows shows those as letters. The two "Weekly" presets repeat once a week. You can also save your own preset. Stored in `blocks.json`. Setting up the calendar should feel easy and quick: sensible defaults, everything for a block in one place.
  Blocks snap to 15 minutes. A preset can be dragged straight onto the grid, or clicked and then placed with a click. A picked preset stays picked, so it can be placed on several days; Esc or clicking it again puts it down. Clicking the grid with no preset opens the block editor with one hour filled in, and dragging fills in the dragged time. Your own presets are saved with "Also save as a preset" in the editor and have a delete button. Overlapping blocks sit side by side. Blocks outside the time range stay saved, and a line under the grid says how many there are.
  Changed after 3.5: one click selects a block (white outline, edit and delete buttons on it), a double-click opens the editor. Del or the delete button deletes the selected block, Esc or a click on empty time lets go of it. On a repeating block, delete asks "Only this class" (cancels it, Enter picks this) or "All classes".
  Added after 3.5: a plus button after the presets makes a new preset with a name, emoji, colour and length. The editor and this dialog share "All emojis", which has search and groups, and the colour picker: 8 colours in light, mid and dark. A block saves a colour tag (`purple-mid`), not a colour. The Colours button next to Days off picks the palette (Classic, Neon, Preppy pink, Midnight, Meadow, Sunset, Muted, and the one-family palettes Light pink, Bubblegum, Sage and Peach), which has its own version of every tag, so changing it recolours every block at once. Blocks saved before tags keep their saved value and show as the closest tag until they're edited. Blocks are filled with their full colour, with text in a dark or light tint of it. Colours are set only in the preset dialog and the Colours panel, not in the block editor. Double-clicking any preset edits it, built-in ones too (changes to those are saved in `presets` under the built-in id). A block takes the colour of the preset with its name and follows that preset's renames and new emoji; blocks of a name with no preset keep their own colour, which the Colours panel can change for all blocks of that name. The emoji list comes from `unicode-emoji-json`. It leaves out country flags (Windows shows them as letters), emojis newer than version 12.1 and combined emojis that Windows draws in pieces, because Windows 10 can't draw those. Skin tones are not offered.
  Changed after 3.5: dragging on the grid no longer makes a block. It draws a box that selects every block it touches, and Del or the delete button then deletes them ("Only these classes" or "All classes"); dragging a block still moves that block alone. A click on empty time makes a block. The block editor only shows name and emoji for a block with no preset, and changing them there changes every block of that name; a block with a preset shows them as text. The Clear button next to Colours removes every block and class after asking; presets stay, and Enter doesn't confirm it.
  *Done when:* a preset block can be placed in two clicks; a block can be moved, resized, renamed, recoloured and given another emoji; blocks survive a restart and show up in every week; deleting asks for confirmation.

- [x] **3.4 One-time blocks**
  Arrows move between weeks, with a button back to this week. When adding or editing a block you can mark it as a one-time occasion: it shows only on that date, and looks different from repeating blocks (dashed edge, "once" after its time). Dragging one to another day changes its date; the editor can put it in any week. Presets place repeating blocks, which the editor can turn into one-time ones.
  *Done when:* a one-time block shows in its own week and not in the next; a repeating block shows in both; one-time and repeating blocks can sit in the same week; they can overlap without one hiding the other.

- [x] **3.5 Schedules and days off**
  A block can have a schedule: chosen weekdays (Art class once a week) or every N days, from a start date until an end date (Art class for 4 months). Each date it falls on is one class of that block. Days off are customisable: you pick exactly which weekdays are off, or none, and the default is Saturday and Sunday. For "every N days" only working days are counted, so every 3 days from a Monday gives Mon, Thu, Tue, Fri. A single class can be cancelled (it stays visible, crossed out with 10% of its colour, and never counts as overdue) or moved to another date and time, without changing the rest of the series.
  The block editor picks how it repeats: Weekly (weekdays, optional start and end), Every few days (start, optional end) or One time, and says how many classes that gives. One weekday with no dates is a plain weekly block, like before. Chosen weekdays stay even on a day off; only "every few days" skips days off. Clicking a class offers cancel, bring back, move and put back at the top of the editor. Dragging or resizing a class of a schedule changes that class only, while a plain weekly block still moves in every week. The Days off button sits next to the time range, days off are slightly dimmer on the grid, and at least one day has to stay a working day. Changing the days off or a schedule can leave a class's cancel or move on a date that's no longer a class: it then has no effect, and comes back if that date does.
  *Done when:* once a week for 4 months shows in every week of that period and none after it; every 3 days from a Monday, weekends off, gives Mon, Thu, Tue, Fri; with no days off it lands on weekends too; changing the days off moves the classes straight away; a cancelled class shows as cancelled and can be brought back; a moved class shows on its new date only, and the classes after it stay where they were.

- [x] **3.6 Topics per class**
  Each class of a block can have its own topic, shown on the block ("History: Mini test 1"). Open a class, type a topic, and choose how many of the classes after it get the same topic. Turning on numbering counts them for you: "Mini test" for 9 classes gives Mini test 1 to Mini test 9. Works on every repeating block. Stored in `classes.json`.
  The fields are at the top of the block editor: "Topic of this class", "Also the next" and "Number them", which says how far it will reach. Cancelled classes after the opened one are skipped and don't get a number. An empty topic takes it off the same classes. Topics are kept under the date of the class, so like cancels and moves they stop showing if that date stops being a class.
  *Done when:* on a daily 12-day block, 9 numbered mini tests followed by "Revision" for 3 classes shows the right topic on each day; "Sculpting" set on one weekly class for the next 2 reaches exactly 3 classes; changing one class afterwards leaves the others alone; topics survive a restart.

- [x] **3.7 Started and done**
  A switch when setting up a block says whether it counts as a lesson. Classes of a block that counts get a circle with three states: not started, started and done. Clicking moves it on; `startedAt` and `doneAt` are recorded. Presets count by default, except Meal and Shower.
  The circle is an empty ring, a half-full ring or a full disc with a check, on the left of the block. A third click goes back to not started and clears both times. "Counts as a lesson" is in the block editor and the preset dialog; a preset's switch only applies to blocks placed from then on. A new block with no preset starts with it off. Blocks made before this step follow the preset with their name. Cancelled classes have no circle but keep their state.
  Changed after 3.7: marking happens only on the blocks. Hand-added lessons are gone (see 3.1), and a block no longer needs an end date to count, because nothing needs the total any more.
  *Done when:* a class can go from not started to started to done and back; the state survives a restart; going back clears the recorded times; a block with the switch off has no circles; the three states are easy to tell apart.

- [x] **3.8 Goals**
  Several goals, such as finals, matura or holidays, each with a title and a date, and any of them can be marked high priority. Add, edit and delete them. The Calendar shows the time left to the nearest goal, and to each high-priority goal. Passed goals move out of the way. A block's schedule can end at a goal instead of a date. Stored in `goals.json`.
  The Goals button next to Days off opens one dialog that adds, edits and deletes goals, with passed ones in their own list at the bottom. Above the week, a pill shows each countdown (the nearest goal, then the other high-priority ones, which have an accent border); clicking a pill opens the dialog. A goal counts through its own day, which shows "Today". The block editor has "Or end at a goal" next to the end date. Moving a goal moves the end of its blocks; deleting it leaves them ending on that date.
  *Done when:* with goals 10 and 200 days away it shows "10 days left" for the nearest; a high-priority goal shows its own count even when it isn't the nearest; a passed goal no longer counts as nearest and never shows a negative number; a block ending at a goal follows it when the goal's date changes; goals survive a restart; deleting asks for confirmation.

- [x] **3.8b View and edit modes (added)**
  The Calendar opens to look at: week arrows, goal pills, the blocks and their circles. Clicking a block opens a read-only card with its topic, date, time and how it repeats; clicking a goal pill opens a read-only list of all goals with their days left. The Edit calendar button shows the presets, From and To, Clear, Colours, Days off and Goals, and turns on adding, selecting, dragging, resizing and the block editor, until Done editing. It always opens in view mode.
  *Done when:* on opening, none of the editing controls show; dragging or clicking in the grid changes nothing; clicking a block shows its details; a circle still works and doesn't open the card; Edit calendar brings back everything as it was, and Done editing hides it again.

- [x] **3.8c Accent follows the palette (added)**
  The orange accent is gone. The palette in the Colours panel sets the accent of the whole app: a neutral grey with a palette of all colours, and the complementary colour with a palette of one family (Light pink teal, Bubblegum mint, Sage dusty rose, Peach sky blue). Each has a version for dark and light mode.
  *Done when:* with Classic the now line, today's column and primary buttons are grey; picking Sage changes them to rose straight away, and it survives a restart; every accent reads well in dark and light mode.

- [x] **3.8d Dragging moves the whole series (added)**
  Dragging or resizing a class changes its whole block, in every week, like the original of an array: a block on Mon and Thu dragged a day later is on Tue and Fri. This replaces "dragging a class of a schedule changes that class only" from 3.5, and works the same for several selected blocks. Topics, marks and cancels stay on their classes, also the ones already past. A schedule keeps its start and end dates, except that "every few days" starts that many days later. "Move this class" in the block editor still moves one class, and a class moved that way is the exception: it stays where it went when its block moves, and dragging it moves it alone.
  *Done when:* three selected blocks, one of them on two weekdays, dragged a day later and an hour later show there in every week; a topic stays on its class; Move this class still moves one class only.
  Changed by 3.8f: moving the whole series, past included, was replaced by the three move modes.

- [x] **3.8e Every few weeks (added)**
  A third way to repeat, next to Weekly and Every few days: every N weeks from a start date, optional end. Days off don't move it. For a class that's every 4 weeks with one 5-week gap, "Extra weeks after this class" in the block editor adds weeks to that one gap: every class after it moves along and keeps its topic and marks, and the 4 weeks carry on from there. 0 takes it off. An end date stays where it is, so a last class can fall past it. Preset lengths also got 2h 30 minutes.
  *Done when:* every 4 weeks shows in the right weeks only; 1 extra week after one class gives one 5-week gap and 4-week gaps after it; a topic on a later class stays on it; setting it back to 0 restores the dates; dragging keeps the gap.

- [x] **3.8f Move modes (added)**
  In Edit calendar a right-click anywhere on the calendar goes through three modes, and a line at the bottom of the card says which one is on. It starts on 1 each time the Calendar opens. They decide what dragging or resizing a class of a repeating block changes, also for several selected blocks:
  1. Only this class: the same as Move this class.
  2. This day from now on: this class and its weekday in later weeks. The block's other days and earlier weeks stay. On "every few" schedules, which have no weekdays, it's this class and all later ones.
  3. All days from now on: all days of the block, from today or from the week on screen if that's later. Classes that already happened stay, unless one of them is the class being dragged, which then starts the move.
  Modes 2 and 3 split a block at the date: the parts carry the same `series`, so "All classes" deletes them together. Editing a part in the block editor changes that part only. A block with nothing before the date isn't split. Topics, marks and cancels stay on their classes. A class moved on its own still moves alone, and one-time blocks just move.
  *Done when:* with a block on Mon, Tue and Wed, mode 2 on Wed changes Wed in this and later weeks only; mode 3 leaves classes before today and moves every day after; mode 1 moves one class; a right-click changes the line at the bottom; deleting all classes removes every part.

- [x] **3.8g Goals on the calendar (added)**
  A goal can have a From and To time, both or neither. With times it shows on its date in the week, dashed like a one-time occasion, with "!" before its name, in the palette's mid red (the complement in a palette of one family). It sits beside blocks at the same time. It can't be dragged: clicking it opens the goals, to read or, while editing, to change. Passed ones dim like other blocks.
  Added after 3.8g: a block ending at a goal with times stops at the goal's start. On the goal's day, a class that overlaps the goal or comes after it doesn't happen; one that's over when the goal starts still does. This follows changes to the goal's time and the block's time, also for blocks saved before this. A goal without times keeps that day's classes. If the goal is deleted, the block keeps the classes it had.
  *Done when:* a goal with times shows at the right time on its date only, in the alert colour; without times it doesn't show; only one time set can't be saved; changing the palette recolours it; editing the goal moves it; times survive a restart.

- [x] **3.11 Stat pill on Home**
  A "Days left" pill in the top bar with the days left to the nearest goal; clicking it opens the Calendar, like the big Calendar button. No lesson counts.
  It looks like the goal pills in the Calendar: the goal's name and days left, with an accent border when it's high priority. Goals are read each time Home opens. It only shows on Home.
  *Done when:* changing the nearest goal's date in the calendar and going back to Home updates the pill without restart; with no goals the pill isn't shown.

- [x] **3.12 Notifications**
  A Windows notification 5 minutes before a time block starts ("Get ready for History: Mini test 1"). Only works while the app is open; nothing runs in the background. Can be turned off in Settings, and is on by default. Free time and blocks already under way send nothing.
  Only classes of blocks that count as lessons send one, so Meal and Shower stay quiet, and cancelled classes send nothing. The check runs every 20 seconds in the main process (`electron/reminders.ts`), and a class opened in the last 5 minutes before it starts still sends one. Clicking the notification brings the app to the front. Also here: the big Calendar button on Home moved above the tiles.
  *Done when:* with the app open, a block starting in 6 minutes sends one notification about a minute later, and only one; a one-time block on another date sends nothing; turning it off in Settings stops them at once and survives a restart.

- [x] **3.12b Calendar start date (added)**
  "Calendar starts" in Edit calendar sets the date the calendar begins; empty shows everything, and that's the default. Days before it are a quiet striped blank area with no hour lines, with a dashed line where it starts and a short note. Earlier weeks can still be opened, and look the same. Blocks and goals there stay saved but don't show, send no notification, and new ones can't be placed or dragged there.
  *Done when:* with a start on a Friday, Monday to Thursday of that week are blank and Friday on looks normal; earlier weeks are fully blank; clicking or dropping a preset in the blank area does nothing; emptying the date brings everything back; it survives a restart.

- [x] **3.12c Plan file (added)**
  "Plan file", at the bottom of Edit calendar next to the move mode, exports the whole calendar as one JSON file the user places anywhere, and imports such a file on another PC, so that PC looks the same. The file (`shared/plan.ts`) has the blocks, presets, classes (topics, done marks, moved and cancelled), goals, palette, time range, start date and days off. The main folder and notifications stay with each PC, and notes on files aren't in it, because they live in "My notes".
  Import reads the file first, says how many blocks and goals it has and asks before replacing anything. It replaces, it doesn't merge. A file that isn't a plan, is broken or comes from a newer version is refused and nothing changes. No cloud or accounts: the user carries the file.
  *Done when:* exporting a calendar and importing the file into an empty one brings back blocks, presets, topics, done marks, goals, palette, time range, start date and days off, without a restart; the main folder and notifications stay as they were; a wrong file says so and changes nothing; cancelling at any point changes nothing.

## Phase 4 — Settings and appearance

- [x] **4.1 Settings dialog**
  Rows of label + muted description + control. Interface size (UI scale 80–150%), change main folder (the dialog and the main-folder row already exist since 1.2).
  *Done when:* UI scale 125% makes everything bigger and survives restart; changing the main folder shows the new categories immediately.

- [x] **4.2 Keyboard shortcuts editor**
  List of actions with editable keys; conflict detection with an offer to swap.
  Changeable: go back, zoom in and out, fit, actual size, undo, redo, save notes, move the page (hold). Keys whose job is part of how the app works stay fixed (Esc, Enter, Tab, Delete, Backspace, arrows, Ctrl+C/V/X/A), and so do keys the window itself uses (Ctrl+R, Ctrl+W, Ctrl+0, Ctrl+-, F11 and the like): picking one says why. The old extra keys (= for zoom in, Ctrl+Shift+Z for redo) work while the action has its default. Stored as `shortcuts` in `settings.json`; the logic is in `shared/shortcuts.ts`.
  *Done when:* assigning a key already used by another action shows the conflict and "Swap" swaps both; new shortcuts work immediately and after restart.

- [x] **4.3 Theme engine (logic only, unit-tested)**
  Derive all tokens from bg / panel / text / accent; radius scale; contrast auto-fix in 5% steps reporting which colours changed.
  In `src/theme/engine.ts` (tests in `tests/theme.test.ts`); not applied to the window yet, that comes with 4.5. `deriveTheme` returns every CSS variable (colours, selected state, heat ramp, overlay style, radius scale, font stacks), whether the theme is dark or light (from bg), and a list of adjusted colours with before, after, the contrast reached and its target. A theme can give exact values instead of derived ones (Classic gives all of VISUALS.md's, so it looks the same once the engine drives it); those are contrast-checked too. Text is fixed first, so text-2 and muted mix from the fixed text. If the accent-ink can't reach 4.5:1, the accent itself moves away from the ink. If no colour can reach a target (text on a mid-grey panel), the fix takes black or white and reports it as not reached. Danger on a light theme defaults to #c94f4f, since #e06c6c is under 3:1 on white. On Preppy pink and Sage the mixed muted colour lands just under 4.4:1 and gets nudged one step darker.
  *Done when:* `npm test` passes tests that check every preset meets the contrast targets in VISUALS.md, and a deliberately bad theme (grey text on grey) gets fixed and reports the adjusted colours.

- [x] **4.4 Bundled fonts**
  System, Inter, Nunito, Atkinson Hyperlegible, Lora, Playfair Display (400/600/700); separate body and heading font.
  Woff2 files from `@fontsource/*` (OFL), only the latin and latin-ext parts (Polish letters are in latin-ext), about 570 KB in all. Atkinson Hyperlegible has no 600, so it uses its 700. `src/theme/fonts.css` holds their `@font-face` rules and is made by `node scripts/make-fonts-css.mjs` (run it again after updating a font package). The list of fonts is in `shared/fonts.ts`. Until the Appearance dialog exists, Settings has two rows, "Font" and "Heading font" (headings are h1–h3), each list showing its fonts in their own look. They're saved as `bodyFont` and `headingFont` in `settings.json` and applied before first paint; 4.5 moves them into the theme. Text boxes keep their own Inter (2.7).
  *Done when:* with Wi-Fi off, every font choice visibly changes the UI.

- [x] **4.5 Appearance dialog**
  Mode (System/Light/Dark), theme preview grid (Classic, Preppy pink, Midnight, Sage), edit fields, live preview, Save / Save as new / Reset to saved / Reset to default. Applied before first paint.
  Decide here how a theme's own accent works with the accent from the calendar palette (3.8c).
  Decided: each theme has "Accent follows the calendar palette". It's on for Classic, so Classic keeps the 3.8c accent, and off for Preppy pink, Midnight and Sage; editing the accent turns it off. Opened from Settings → Appearance → Open…. Picking a card applies it at once; edits are a live draft until Save, and leaving them (closing, another card, Mode) asks Save / Discard / Cancel. Mode is for Classic only (it has a dark and a light version); other themes are always their own light or dark, and Mode sets Electron's `nativeTheme.themeSource`, so `prefers-color-scheme` follows. Save on a built-in keeps it in `themes.json` under the built-in's id, and Reset to default removes that. Your own themes have a Name field and a delete button on their card (asks first). Editing Background, Panels or Text derives the mixed colours again; colours the contrast fix changed are listed under the fields. The fonts from 4.4 moved from Settings into the theme; the old `bodyFont` and `headingFont` in `settings.json` are ignored. Before first paint: the main process serves the theme as `cmtheme://local/theme.css`, linked in `index.html` (a stylesheet blocks the first paint until it's loaded); its rules use `html:root` so they beat `tokens.css` whatever order the build puts them in. The window background follows the theme. Live changes go into a `<style>` built by the same `themeCss` (`shared/theme.ts`, where the theme engine moved).
  *Done when:* editing the accent updates the app live; "Save as new theme" adds a card to the grid; restarting with a custom theme shows no flash of the default colours.

- [x] **4.6 Day themes + theme import/export**
  Three new themes, Koi, Forest and Mountains, take their mood from their zen scene and follow the time of day (VISUALS.md "Follows the time of day"). Any light theme can follow it too with a switch in Appearance; Preppy pink and Sage get their own night colours. Day and night fade into each other, timed by the sun clock (`shared/sun.ts`): sunrise and sunset for the date at the latitude set in Settings (default 50°N), so winter evenings come earlier and last longer. The zen scenes follow the same sun clock (the koi keep their 22:00 bedtime). Logic in `shared/theme.ts` (`themeAt`), the minute from `src/app/dayClock.ts` (the dev-only Test time and Test date, in Week and Zen view, `src/calendar/TestClock.tsx`, drive it while set; the date moves only the sun). The Street zen scene is removed (a saved `zenScene: 'street'` becomes Forest). Export / Import a theme as a JSON file (`electron/themes.ts`); an import becomes one of my own themes with a free name.
  *Done when:* Koi, Forest and Mountains cards exist; with Preppy pink and its switch on, dragging Test time through the evening and the early morning shows a smooth fade with no jumps; Settings shows today's sunrise and sunset, and changing the latitude moves the evening; dragging Test date from June to December moves sunset from about 21:30 to 16:00 and the scene and app follow; `npm test` checks text contrast at every minute of every day theme (≥ 7:1, ≥ 4.5:1 during the fade), no jumps, that the bg stays apart from every scene's edges, and the sun times; Street is gone; exporting a theme, deleting it and importing the file brings it back.
  Start screen background (none / colour / image) was planned here first and dropped: a leftover idea. A hard switch to night at 20:15 was replaced by the fade, timed by the real sunset for the date.
- [x] **4.7 First-use tours (added)**
  Each screen shows a short spotlight tour the first time it opens: Home, Category, Viewer, Test mode (first time it is switched on), Calendar, Edit calendar and Zen. The screen dims except the highlighted part, with a bubble beside it (title, a line or two, Back / Next / Skip, "3 of 7"); Esc skips, Enter or → goes on, ← goes back. A step whose part isn't on screen (no goals yet, no notes yet) is left out. A tour waits while a dialog is open (the starter sets come first). Seen tours are stored as `toursSeen` in settings; an existing settings file with a main folder counts all tours as seen. Settings → General → Tours has "Show again", which clears them.
  *Done when:* with a fresh data folder, picking the main folder starts the Home tour, and each other screen starts its own tour the first time it opens (Calendar after the starter sets); Skip and the last Next end it and it doesn't come back after a restart; my existing settings show no tours until I click "Show again" under Tours in Settings, and then each screen shows its tour once more.
  Built as `src/tour/Tour.tsx` (spotlight, bubble placement, keys) with the texts in `src/tour/tours.ts`; parts are marked with `data-tour` attributes, and a test checks every tour target is marked somewhere. Checked by driving the built app over DevTools on a test data folder (`BANDICROC_DATA_DIR`): all seven tours, steps without their part left out, the starter sets first, nothing after a restart, nothing for existing settings until Show again.
- [x] **4.9 Clear all goals, hard reset (added)**
  The Goals dialog gets Clear all (Edit calendar only, after asking; blocks ending at a goal keep their end date, as when deleting one). Settings gets a Reset section with Reset everything…: a dialog lists what goes, and its Reset button works only after typing RESET. The main process (`electron/reset.ts`) moves every "My notes" folder the app made (next to the main folder, and those of older main folders in the notes index) to the Recycle Bin, deletes the data folder and the settings.json left in the old ClassMaterials folder (else the rename migration would bring it back), and restarts. With a test data folder (`BANDICROC_DATA_DIR`) the old folder is never read or touched. A folder is only removed if it is named "My notes" and is not, contains or sits inside the main folder or any original file (`notesFoldersToRemove` in `electron/notes.ts`).
  *Done when:* Clear all empties the goals and the pills, and a block that ended at a goal keeps its last class; Reset everything stays greyed until RESET is typed, then the app restarts on the first-run screen with default settings and theme, an empty calendar and no goals, the tours show again, My notes is in the Recycle Bin, and the main folder's files are unchanged.
  Checked by driving the built app on a test data folder: Clear all asked, emptied goals.json and the pills, and the block ending at a goal kept `until`; Reset stayed off for "reset" and on for "RESET"; after it the app restarted on the first-run screen with only default settings, the test My notes was gone to the Recycle Bin, and the materials' files and the real data folders were byte-for-byte unchanged. A first run showed the rename migration pulling the old ClassMaterials settings back in after a reset; fixed as above.

- [x] **4.8 Goals file (added)**
  The Goals dialog gets Export… (also read-only) and Import… (Edit calendar only), like the presets file: `{ kind: 'bandicroc-goals', version: 1, goals }` (`shared/goals.ts`). Import shows the goals in the file, then Replace mine or Add to mine (Import when there are none); Add skips a goal I already have with the same name and date. With Replace, a block ending at a goal that goes keeps its end date (as when deleting it); a goal with the same id stays attached to its blocks, which follow its date. A file that isn't a goals file changes nothing.
  *Done when:* exporting my goals, deleting one and importing the file with Add brings it back without doubles; Replace with a file of other goals swaps them and blocks that ended at the old goals keep their dates; a presets or plan file is refused with a note; in read-only mode only Export shows.

## Phase 5 — Packaging

- [x] **5.1 Final installer**
  The installer itself was built early as 2.4b. Here: give the app its own icon, set the version to 1.0.0, and build the installer for the finished app.
  *Done when:* installing the new `.exe` over an older install keeps all data and shows every feature; the Start-menu entry and the app window show the app's own icon.

## Extras

- [x] **Zen view**
  The calendar next to a quiet scene that follows the time of day, with the clock, what's next, a calm line and box breathing. Zen 1 shows the day, Zen 2 the four hours around now. Scenes: Forest, and Koi (a pond from above with lilies and koi that sleep at night). A Test time slider shows when running from the project. Stored as `calendarView`, `zenScene`, `zenZoom` and `breath` in `settings.json`; they stay out of the plan file. The logic is in `shared/zen.ts`.
  *Done when:* Zen is still there after a restart, with the same scene and zoom; Zen 1 shows one day and arrows reach other days; Zen 2 shows two hours each side of now, moves with the time and reaches past midnight; a block opens and its circle marks it; the scenes match the time of day; the koi swim by day, go to sleep at 22:00 and wake at 06:00, also while the view stays open; each side of the breath can be set and is kept; Test time moves the whole view and is gone in the installed app; Week brings the full calendar back.

- [x] **Pixel-art zen scenes**
  The zen scenes are drawn in pixel art, about 320 pixels across and scaled up sharp: Forest and Koi stay (redrawn and upgraded), and a third scene, Mountains, shows layered ridges fading into haze with spruces in front, in the warm colours of an evening in the hills: pale teal sky, golden haze, olive and green ridges. Soft colour changes are flat bands of close values with ragged edges, not dithering. The colours no longer jump between 4 phases: each scene has keyframes from night through dawn, morning, day, afternoon, golden hour, sunset and blue hour, blended minute by minute. The text plate gets its own colour that is darkened or lightened just enough to keep the text readable at every minute. Drawn on a canvas at about 12 frames a second (`src/calendar/pixel/`); colours and keyframes in `shared/zen.ts` and `shared/pixel.ts`. Stored as `zenScene: 'mountain'` in `settings.json`.
  Street, Park and Café were tried and removed.
  *Done when:* all three scenes show in pixel art and follow the time of day without jumps (drag Test time slowly from 00:00 to 23:55); clouds drift, the sun and moon cross, stars twinkle at night, the lake shimmers; the koi swim, sleep from 22:00 and wake at 06:00; the spruces in Mountains and Forest sway; the Mountains button is kept after a restart; `npm test` checks the text contrast at every minute of every scene; with reduced motion turned on, the scene stands still.

- [x] **Real moon in the zen scenes**
  The moon follows the real sky, worked out offline from the date, time and latitude (`shared/moon.ts`): its phase (lit part, waxing lit on the right), and its rise and set times, about 50 minutes later each day. It can be missing at night (around new moon) and up in the day as a pale disc beside the sun; the Koi reflection follows it. The Test date slider shows other days.
  *Done when:* the phase on a few dates matches a moon calendar (full, first quarter, new); on a full-moon date it rises near sunset and is up all night; on a new-moon date the night sky has no moon; a waning moon shows in the morning sky; Forest, Mountains and Koi all draw it.

- [x] **Folders inside a category as tiles**
  For big folders with many levels (an arts folder with folders in folders). A category shows one level at a time: the folders right inside it as tiles with how many PDF/PNG/JPG files each holds at any depth (click one to go in), then the files right in it as a list or grid, with notes and export as before. A path bar above (Arts › Painting › Oils) has the earlier steps as links and the folder on screen as the heading. Back and Esc go up one folder at a time (the top bar's back button names the folder above), then Home; the viewer goes back to the folder the file was opened from; a file opened from a class's details goes back to the Calendar. A folder that disappears sends you back to its category, a category that disappears to Home. New IPC `folder:level` (`listFolder` in `electron/files.ts`) lists one level with the notes of its files; the category tour has a "Folders inside" step.
  *Done when:* Arts with Painting › Oils › Week 2 shows Drawing and Painting as tiles with their counts and Cover.png below; clicking Painting, Oils, Week 2 shows the path Arts › Painting › Oils › Week 2; opening Sketch.png and pressing Back returns to Week 2; Esc goes to Oils; clicking Arts in the path goes to Arts; Esc there goes Home.

## To do / known issues

- [x] **Week card ignores the theme.** The Week card (`.week-frame`, `cleanAt` in `shared/theme.ts`) is pinned to the theme's fixed day/night colours, so it stays dark on light themes. It must use the same colours as the rest of the app at every time of day, with its panel still clearly set apart from its border and the page.
  *Check:* with Sage, Preppy pink, Classic light and a day theme (Test time 12:00 and 23:00), the Week card matches the app's panels and its edge is clearly visible.
  *Fix:* the Week card no longer gets its own colour rule (`cleanAt` and `WEEK_FRAME` removed from `shared/theme.ts`). That rule, from the theme sheet loaded at start, stayed in place after a theme change, so the card kept dark night colours on light themes. Its edge is the border 20% toward the text colour, at least 1.4:1 against both the card and the page for every theme at every minute (test in `tests/themeDay.test.ts`).

- [x] **Zen scenes don't fit wide or big screens.** On a 5120×1440 (32:9) screen the scene is broken. It must fill any window size and shape: on wider windows the scene extends sideways (more of the landscape), on bigger ones it scales in whole pixels, never stretched or blurred.
  *Check:* resize the zen window from narrow to full 32:9 and to a small window: the scene always fills its side, pixels stay square and sharp, nothing is cut off oddly.
  *Fix:* the scene was always scaled to fit its 1200 units of width, so a 32:9 card zoomed in until only the ground showed, with huge art pixels. Now at least 600 units of height always show (`viewFor`), the land continues to the right (`sceneSpan`, `repeats`), and the art pixel size comes from the scene's scale, not the card's width. Checked at 1900×1000, 5120×1440 (Forest, Mountains, Koi) and 1000×650.

- [x] **"Block", not "class" or "lesson".** Everywhere in the app (dialogs, tours, helper texts, menus, move modes), a block's occurrence is a "block", e.g. "This block: Friday, 13 November", "Cancel this block", "Repeat for N more blocks". "Counts as a lesson" becomes "Counts as tickable" (anyone can tick blocks off, not only students). Preset names such as Lecture stay. SPEC.md and VISUALS.md follow in the same commit.
  *Check:* no "class" or "lesson" left in the block dialog, its tours, the Edit calendar tour or the move-mode menu; the circle still works on tickable blocks.
  *Fix:* every visible text in the block dialog, delete and move dialogs, Files dialog, preset dialogs, Settings (notifications), schedule summaries and tours now says block / blocks; "All classes" became "All of them" and "Only these classes" "Only these blocks". Preset names (Weekly Art class, Instrument lesson) and the starter-set tour line about class lengths stay. Code and data names (`countsAsLesson`, `classes.json`, `CalendarClass`) are unchanged, so existing data loads as before.

## Calendar: block dialog and repeats

- [x] **Block dialog in folding sections**
  The block dialog groups its fields under collapsible headings: **This block** (cancel, move, topic), **Time** (Repeats, days, Starts/Ends/goal, From/To/How long), **Notes and links** (note, the web link with "What it says", and the pinned folder with its files: an external and an internal link side by side, with the shared "Repeat for N more blocks"), and **Settings** (preset, Counts as tickable). Open/closed state per heading is remembered.
  *Done when:* the dialog opens with Time and This block open and the rest folded; folding a section is remembered after closing and reopening; every field still saves as before.
  *As built:* the name (or preset tag) stays on top, outside the sections. This block holds cancel, move, put back and extra weeks; the topic moved to Notes and links, next to the web link, since "Repeat for" covers both. Notes and links holds the note, the pinned folder with its helper and this block's files, the link, the topic, Repeat for and Number them. Defaults: This block and Time open, Notes and links and Settings folded; a folded heading shows a summary ("Weekly · 10:00–13:15", "note, folder, link", "Tickable"). Open state is kept in localStorage (`block-dialog-sections`). While the block tour hasn't been seen, every section shows so the tour can point inside them.
  *Changed after use:* the sections became This block, Time, Details (note, topic, Counts as tickable, save as preset) and Links and files (web link, pinned folder, this block's files), with dashed dividers and small labels (Web link, Pinned folder) inside. The topic and the link each got their own Repeat for: `linkRun` counts the link on its own, and `setTopics` past the new count now drops only what the edit is about (topic or link). The dialog saves them as two edits (`TopicEdit[]`). A "block-folder" tour step explains the pinned folder.

- [x] **Every day, several times a day, typed length**
  Repeats gets "Every day" (all seven days in one click, still editable). A block can happen several times a day: a "Times a day" list where each row has its own start time and length (Meal 1 08:00 15 min, Meal 2 12:00 20 min…), names numbered automatically and each editable, plus a quick filler ("4 times, every 4 h, 20 min each") for even schedules. How long accepts a typed length (such as 40 min or 2h 40m) as well as the list.
  *Done when:* Every day + Times a day 5 shows Meal 1–5 on every day at their own times and lengths from one dialog; the filler sets even times; renaming Meal 3 changes only that one; typing 2h 40m in How long sets To 2 h 40 min after From; all survive a restart and a plan export/import.
  *As built:* Every day is a Repeats choice that ticks all seven weekdays (still a weekly schedule, so days can be unticked). Times a day (1–12, not for one-time blocks) turns From/To/How long into a list of rows: name (empty gives "Meal 2"), start, how long, × (not on the block that was opened, marked "this one"); more rows follow on with the last gap and length; "Same for all: every 3 hours, each 20 minutes · Fill" spreads them from the earliest time and says how many didn't fit before midnight. Each time is its own block sharing `group` and the schedule, look, tickable setting and note; only the opened block keeps a pinned folder; a split part keeps its own schedule. The title stays the preset's name (so preset colour, renaming and tagging work) and `part` holds the shown name; numbered names follow a preset rename. Rows taken off delete their blocks and classes; down to one time, the group ends. Numbering follows the time of day on save. How long (block dialog, preset dialog, the rows and Fill) is a typed box with the usual lengths as choices (`parseLength`: 40, 40 min, 1h, 1,5h, 2h 40m, 2:40, 1 hour 30 minutes). Checked in the app: a new Meal block, Every day, 5 times from 08:00 every 3 hours for 20 minutes with one named Lunch, saved as 5 grouped blocks on every day; reopening Meal 4 lists all five with "this one" on Meal 4.

- [x] **Breaks inside a block**
  A block can have breaks (name, start, length), e.g. Work 08:00–16:00 with Meal break 10:00 15 min, Lunch 12:00 30 min, Meal break 14:00 15 min. A break shows as a lighter striped band inside the block with its name and time, and moves and resizes with the block. Stored as `breaks?: { title, start, minutes }[]` on the block (start in minutes from the block's start), carried in plan files.
  *Done when:* an 8 h Work block with 3 breaks shows 3 bands at the right times; dragging the block moves the bands with it; breaks survive a restart and a plan export/import.
  *As built:* the Time section has an "Add a break" button and one row per break (name, start as a time of day, how long as a typed length, ×), for blocks with one time a day; a break must lie inside the block or Save is off. Breaks are stored relative to the block's start, so dragging, moving one class or "from now on" moves them along; a shorter block cuts or hides them (`breaksIn`). They are shared by every part of a split block, like the note and pinned folder, and not copied onto new Times-a-day siblings. Drawn in Week and Zen (not on cancelled blocks); the name and time sit above the bands, and the resize edges above both. Checked in the app: Geography 10:00–13:15 with Meal break 11:00 15 min and Lunch 12:00 30 min showed both bands on every part of the split block, and on a class moved to 13:00 at 14:00 and 15:00.

## Homework worksheets

- [x] **Word files in the folders**
  `.docx` files are listed in categories and on blocks beside PDF, PNG and JPG, with their own icon. Opening one shows its text, tables and images read-only in the viewer (`docx-preview`), laid out close to Word.
  *Done when:* a `.docx` in a main folder shows in its category and opens in the viewer with its headings, tables and images; a file put on a block opens from the block; other file types still don't show.
  *As built:* `.docx` is a supported file type (`electron/files.ts`, type `word`), so it counts on tiles, lists in categories, joins pinned folders and is served by `cm-file://` and `readFile` like the others; `.doc` and `.pages` stay out, and Word's `~$` lock files are hidden. `DocxViewer.tsx` reads the bytes, lays them out off screen with `docx-preview` (loaded on first use) and shows the pages on the stage: Ctrl+wheel, the zoom keys and a − / % / + / 100% toolbar zoom 50–300%, text can be selected, links are shown but not followed, fonts and web pages packed into the file are left out. No test mode on Word files. A file that can't be read says so.
