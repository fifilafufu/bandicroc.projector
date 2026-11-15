# Bandicroc Projector: Living Spec

Update this file whenever the project changes. Every bigger prompt starts from it.

## 1. What and for whom
A Windows 10 and 11 desktop app that shows a folder of PDFs and images (PNG, JPG) as categories, opens them in a built-in viewer with an annotation test mode, and lets me plan my week in blocks and tick them off toward my goals. On screen, each day's occurrence of a block is called a block too, never a class or lesson.
The user is a person who likes organisation, whose materials come as one folder with subfolders, and who wants to find, read and work on them faster than in Explorer and the browser.

## 2. Screens and data

Screens:
- First run: pick the main folder (picker or drag and drop). The Calendar button and stat pill are here too, so the Calendar works without a main folder or when it can't be found
- Home: one section per main folder (its hidden path with an eye, Change…, Remove) with its subfolders as category tiles; Add a folder… (picker or drag and drop) adds another. Each tile has a pencil to set the name the app shows (the folder on disk keeps its own) and an eye that turns its name into dots (tile, category title, viewer back button). A big Calendar button above, a stat pill with the days left to the nearest goal
- Category: one folder level at a time: the folders inside as tiles with their file counts (click to go in), then the files right in it as a list or grid; the folder name on top, under it a strip with Back and the path (Home › Arts › Painting › Oils), which step back up, as does Esc, one level at a time; then a Folders card and a Files card (with the List/Grid switch), each with its title and count; the viewer returns to the same folder; a file with notes has a "notes" entry beside it, and an export icon that merges the notes into a PDF/PNG/JPG
- Viewer: PDF, PNG or JPG with zoom and scrolling, an eye button to hide notes, and the test-mode toolbar (pen, text box, highlighter, eraser, edit marks, colours, sizes, undo/redo, save)
- Calendar: opens read-only (clicking a block or goal shows its details, the circles work); everything that changes it shows only in Edit calendar
  - Week: a chosen time range filling the window, a now line, and passed time dimmed. An optional start date blanks everything before it. The Test time and Test date sliders of the Zen view show here too, only when running from the project
  - Starter sets: the first time the Calendar opens (and from Starter sets beside the PRESETS heading) it asks "I'm…": employed, a student, free, or creative. Each shows its preset chips in groups, with their lengths (classes 1 hour; lectures, seminars, labs, studios and workshops 90), the suggested ones ticked (Meal, Sleep, Shower in every set). Esc or a click outside goes back to the four cards. Double-click a chip to change it before adding, or Select several and give them the same length, colour or lesson setting; a tour says so, and that they can be edited later. With presets already there it asks Replace or Add to mine
  - Presets: Select in the PRESETS line picks several presets to give them the same length, colour or tickable setting, or delete them together
  - Presets have their own section under the editing row: a PRESETS heading with Starter sets, Import… and Export… on its line, then the chips; every preset can be edited and deleted. A presets file carries only presets, imported with Replace or Add to mine
  - Time blocks with name, emoji and colour, repeating on weekdays, every few days or every few weeks (one gap can be longer), on custom dates picked in a month calendar (no pattern; the last date is the end), or one-time. Presets add them quickly and set their colour, name and emoji for every block of that name. Colours are tags whose look comes from the palette in the Colours panel
  - Click empty time to add, drag to select several, drag a block to move. Right-click switches what a drag changes: only this block, this weekday from now on, or all days from now on. Every mode works on every block, however it was moved or resized before. "From now on" sets every block it covers to the dropped time and length, undoing single-block changes: this weekday from the dragged block on, all days from today on, wherever the drag is (earlier days stay)
  - A cancelled block stays crossed out; with another block or goal over it, it hides (faint in Edit calendar, so it can be brought back), and the dialogs say so
  - A block can have a note and a pinned folder from the materials: the folder's files go on its next blocks in name order (2 before 10), skipping cancelled blocks and ones with a typed topic, and name the block. A Files dialog leaves files out, drags them into another order or block, sets how many go on each block and which block gets the first; one block's files can be changed on their own; files added later join at the end. Clicking a block lists its files, each opening in the viewer (Back returns to the Calendar), or says "File not found"
  - The block dialog: the name on top, then folding sections with dashed dividers between their groups, remembered open or closed: This block (cancel, move, extra weeks; only when opened from the calendar), Time, Details (note, topic with its own Repeat for, Counts as tickable, save as preset), Links and files (web link with its own Repeat for, pinned folder and this block's files)
  - Each block can have a topic ("History: Mini test 1") and a web link ("Join Zoom" + an http(s) address), each set on it and the next N blocks with its own "Repeat for N more blocks" (reopened, each shows how many later blocks still carry it, one less on each next block; lowering it takes it off the ones past the new count); a block with a link shows a small link mark, and the block details show a button that opens it in the default browser, only on that click; blocks that count as tickable have a circle: not started, started, done
  - Goals: dated, optionally high priority and timed. Pills above the week count down to the nearest and each high-priority goal. A timed goal shows on its date in an alert colour, and a schedule can end at a goal. Export… saves the goals to a goals file; Import… (Edit calendar) adds them with Replace or Add to mine; Clear all (Edit calendar) deletes every goal after asking
  - Clear empties the calendar after asking (presets stay). Plan file exports the whole calendar to one file and imports it on another PC, replacing after asking; my presets stay and it asks whether to add the plan's presets I don't have (if not, their blocks are left out); the main folder, notifications and notes stay out of it
- Zen view: the Calendar beside a quiet pixel-art scene (Forest, Mountains or Koi) that follows the real time of day, with earlier and longer evenings in winter (see VISUALS.md). A button mirrors the scene left to right (not Koi). Zen 1 shows a day, Zen 2 the four hours around now. Beside it: the clock, what's next, a daily calm line and a breathing circle (box breathing, each side 1–20 s, a hold can be 0). Blocks open and their circles work; nothing else edits here. Kept until Week is picked. Test time and Test date sliders (the date moves only the sun) show only when running from the project
- Tours: each screen (First run, Home, Category, Viewer, Test mode, Calendar, Edit calendar, the block dialog, Zen, Appearance) shows a short spotlight tour the first time it opens: the screen dims except the part being explained, with a bubble and Back / Next / Skip. Steps about something safe to try (themes, list or grid, zoom, zen scenes) leave the highlighted part clickable and say so. Only on a new install; Settings → Tours → "Show again" brings them back
- Settings: one row per part, each with its own button: Appearance (also interface size), Calendar (latitude: when the sun sets, for the zen scenes and day themes; Zen nights: Crisp is cool and deep blue, Balmy warm and lively with a violet dusk and turquoise water; notifications), Keyboard shortcuts, Tours (show again), Main folders (Add…), Reset everything (after typing RESET: deletes all app data, and moves the My notes folders to the Recycle Bin, then restarts as a new install; original files are never touched). Closing a part goes back to Settings
- Appearance: Mode for Classic, theme cards (Classic, Preppy pink, Midnight, Sage, Koi, Forest, Mountains, my own), live edits of colours, fonts, corner roundness and overlay style, with Save, Save as new, Reset to my saved theme and Reset to default, a "Follows the time of day" switch for light themes, a "Theme follows the zen scene" switch (in zen, the app wears the Koi, Forest or Mountains theme of the scene; elsewhere the chosen theme), and Import / Export of a theme file (see VISUALS.md)

Stored data:
- Settings: main folders, names set in the app and hidden names, mode, theme, UI scale, shortcuts, calendar view, zen scene, zoom, nights and mirroring, breathing seconds, latitude, tours seen, time range, start date, days off, block palette, notifications
- Themes: my own themes and edits of the built-in ones
- Notes: the marks of each file as a small file in "My notes" (next to its main folder, mirroring its folders); exported copies go there too
- Annotation index: original path, copy path, last edited
- Time blocks (with note and pinned folder) and presets; each day's block (topic, link, files, started, done, cancelled, moved); goals (title, date, high priority, optional times)

## 3. Definition of done (MVP)
I can open the app and get to any file in my materials in 2 clicks, without the folder being asked for again after the first run.
I can open any PDF, PNG or JPG inside the app, annotate it in test mode, save the notes, and export it as a copy in "My notes" while the original stays unchanged.
I can plan my week in time blocks, tick blocks off as started and done on the calendar, and see how many days are left to my nearest and most important goals.

## 4. What we don't do
- No editing or overwriting original files
- No file types other than PDF, PNG and JPG (.jpg/.jpeg)
- No downloading materials from the school website; I add files to the folder myself
- No cloud sync, accounts or sharing; a plan file I carry to my other PC myself is fine
- No mobile, Mac or Linux version
- No OCR or text recognition on scanned files
- No notifications while the app is closed; nothing runs in the background
- No separate list of things to tick and no progress line saying how far behind I am: blocks are ticked off on the calendar
