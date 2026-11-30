# Bandicroc Projector: Living Spec

What the app is and does now. Full behaviour of each screen is in `docs/spec-screens.md`; read the section for the screen you are working on.

## 1. What and for whom
A Windows 10 and 11 desktop app that shows a folder of PDFs, images (PNG, JPG) and Word worksheets (.docx) as categories, opens them in a built-in viewer with an annotation notes mode, and lets me plan my week in blocks and tick them off toward my key dates. On screen, each day's occurrence of a block is called a block too, never a class or lesson.
The user is a person who likes organisation, whose materials come as one folder with subfolders, and who wants to find, read and work on them faster than in Explorer and the browser.

## 2. Screens
- First run: pick the main folder (picker or drag and drop); Calendar and the key date pill work without one
- Home: one card per main folder with its subfolders as category tiles (files right in it as one tile); add, change, remove folders; per tile a display name and an eye that hides the name; an Answer sheets card (New answer sheet, rename); Calendar button; a days-left key date pill beside the settings gear on every screen but the Calendar
- Category: one folder level at a time (folder tiles, then files as list or grid), path bar and Back/Esc, search (Ctrl+F), sort; "notes" and "filled in" entries with export
- Viewer: open files as tabs along the top (reorder, close, or drag out into a pinned window of its own; keys in docs/spec-screens.md), each keeping its place and unsaved work; Shift empties the back window while files are out; the app reopens on the screen, tabs and windows it was closed with; Done at the end of a file ticks its block, marks the file done (✓ in its folder; right-click to change), closes its tab and goes back, with Undo. PDF, PNG, JPG with zoom (images also turn a quarter at a time, remembered) and the notes-mode toolbar (pen, text box, highlighter, eraser, edit marks, undo/redo, save); Word files as pages with Fill in, highlights and text colours, saved in "My notes" (as "<my name> <file>.docx" with Sign my work)
- Calendar: read-only until Edit calendar; Week grid with time blocks, presets and starter sets, schedules (every day, weekdays, every few days or weeks, custom dates, one-time), times a day, breaks, move modes, cancelled blocks, topics and links with Repeat for, notes and pinned folders whose files go on the next blocks (a cancelled block's files slide on to the next), tick circles and finished early, key dates with countdown pills and files, Time per block (planned and actual, by day, week or month; also in Zen), Shift hides panels step by step (right-click picks what the second press hides; also in Zen), T hides the top bar, Z switches Week and Zen, undo/redo, plan, presets and key dates files
- Month view: weeks of days, each listing its key dates and blocks (time and name in their colour, done ticked) with "+N more"; a click opens that week
- Year view: the whole year as month rows of day cells with each block as a coloured dash (done filled), key dates, today; a click opens that week; overview tiles under it (most active month and weekday, most-done block, hours planned and done, key dates)
- Zen view: the Calendar beside a pixel-art scene (Forest, Mountains, Koi; smooth glossy Aero scenes on the Aero theme) following the real time of day, with clock, what's next, a calm line and box breathing; right-click picks what the second Shift hides
- Answer sheets: a Word file typed in the app as numbered parts (pasted question in a grey box, answer under it), pasted text and pictures, saved on Ctrl+S and when the tab closes; a camera on each part saves it as a picture, like a snip
- Snips: a key over any program while the app is open; a dragged box is saved in Screenshots and copied with its path
- Tours: a short spotlight tour on each screen's first open, only on a new install
- Settings: Appearance, Calendar (12- or 24-hour time, my time zone, week starts on any day, latitude, zen nights, notifications), Keyboard shortcuts, Tours, My name and Put my name on my work (off: my name is nowhere; also in the snip pop-up), Main folders, App folder (open, Change… moves it), All settings (one file to export, and import whole or by part), Reset everything
- Appearance: theme cards, Mode (System, Light, Dark) for every theme that has a dark and a light look, live edits of colours, fonts, roundness and overlay, time of day, theme follows the zen scene, theme follows the document (in the viewer, the open file's colours, which can be saved as my own theme), Aero glass and gloss on every theme (not its sky), Aero zen scenes on or off, theme import/export

## 3. Stored data
- Settings: main folders, names set in the app and hidden names, file order, worksheet boxes grow, the screen the app was on, the open file tabs and windows and how far down each is, images turned on screen, files marked done, the app folder and each main folder's name in it, mode, theme, UI scale, shortcuts, calendar view, days off hidden, time format, time zone, first day of the week, zen scene, zoom, nights and mirroring, what the second Shift hides in zen, breathing seconds, latitude, tours seen, my name, sign my work, time range, start date, days off, block palette, notifications, break notifications, notification sound, the folder for exported files, window position, the snips folder
- Themes: my own themes and edits of the built-in ones
- App folder ("Bandicroc Projector", Documents unless I move it in Settings): "My notes" (per main folder, mirroring its folders: the marks of each file as a small file, and filled-in Word worksheets), "Screenshots" (snips), "Answer sheets" (the Word files typed in the app), "Import-export notes" (exported copies merged with their notes) and "Import-export settings" (where plan, presets, key dates and theme files go by default, each kind in its own folder); never inside or around a main folder
- Annotation index: original path, copy path, last edited
- Time blocks (with note, every-block link and topic, pinned folder, "shows as a break" and "same for every block of this name") and presets; each day's block (topic, link, files, started, done, cancelled, moved); key dates (title, date, high priority, optional times, optional file)
Exact file formats are in `docs/architecture.md`.

## 4. Definition of done (MVP)
I can open the app and get to any file in my materials in 2 clicks, without the folder being asked for again after the first run.
I can open any PDF, PNG or JPG inside the app, annotate it in notes mode, save the notes, and export it as a copy in the app folder while the original stays unchanged.
I can plan my week in time blocks, tick blocks off as started and done on the calendar, and see how many days are left to my nearest and most important key dates.

## 5. What we don't do
- No editing or overwriting original files
- No file types other than PDF, PNG, JPG (.jpg/.jpeg) and Word worksheets (.docx), which are filled in as a copy in "My notes"; no Pages files
- No drawing on Word worksheets: their marks are highlights and text colours, which stay in place in Word
- No downloading materials from the school website; I add files to the folder myself
- No cloud sync, accounts or sharing; a plan file I carry to my other PC myself is fine
- No mobile, Mac or Linux version
- No OCR or text recognition on scanned files
- No notifications while the app is closed; nothing runs in the background
- No separate list of things to tick and no progress line saying how far behind I am: blocks are ticked off on the calendar
