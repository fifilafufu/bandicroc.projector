# Bandicroc Projector

A Windows 10 and Windows 11 desktop app that shows your folders of PDFs, images (PNG, JPG) and Word worksheets (.docx) as clear categories, opens them in a built-in viewer where you can take notes or fill in worksheets, and plans your week in blocks on a calendar. It's made for finding and working on your materials faster than in Windows Explorer and the browser.

Version 1.5.0. Everything in the plan is built.

## Features

### Folders and files

- Pick your materials folder once, with a folder picker or by dragging it onto the window. The app remembers it. You can add more main folders later, each as its own card on Home.
- Each subfolder is a category tile with its number of files. Files lying right in a main folder get one tile of their own, and empty folders fold away under an Empty row.
- Give any tile a name of your own, or hide its name behind an eye. The real folder on disk keeps its name.
- Folder paths stay hidden as dots until you click the eye next to them, so they aren't visible when you share your screen.
- A category opens one folder level at a time: folders inside it as tiles, then its files as a list or a grid, with a path bar to step back up.
- Search a folder (Ctrl+F): every typed word, in any order, ignoring case and accents.
- Sort files by name, date added, date modified, type or size, either way round. Numbers in names count as numbers, so "photo 2" comes before "photo 10".
- Only PDF, PNG, JPG (`.jpg`, `.jpeg`) and Word (`.docx`) files are shown. The lists update by themselves when you add, remove or rename files.
- Any file opens in two clicks from Home.
- **Answer sheets:** a card on Home for Word files you type your homework answers in, as numbered parts of a pasted question and your answer. They save by themselves, and a camera on each part saves it as a picture.
- **Snips:** a key over any program saves a dragged box of the screen to a Screenshots folder, copies it with its file path, and shows a pop-up to drag it onto an upload page.

### Viewer

- Image viewer: fitted to the window, zoom from 25% to 400% at the mouse, drag to move.
- PDF viewer: draws pages only when they're near the screen, so long PDFs open fast. Zoom, selectable and copyable text, a page number box and a page thumbnails sidebar.
- Word worksheets open laid out as pages. **Fill in** lets you type your answers into the worksheet, and highlights and text colours mark it up. It's saved as a copy, "<your name> <file>.docx", so the teacher's file stays as it was.
- The app reopens the file you closed it on, at the same place.
- **Done** at the end of a file ticks the calendar block it belongs to and takes you back.
- Theme follows the document (optional): while a file is open, the app wears the file's own colours, and **Save colours as theme** keeps them as one of your themes.
- Damaged, missing or password-protected files show a message instead of a blank screen.

### Notes mode

- Draw and write on any PDF, PNG or JPG with a pen, a highlighter and text boxes. Marks stay on the same spot at every zoom level.
- The highlighter snaps to the selected text on PDFs, and draws freehand on images and scanned pages.
- Eraser in 3 sizes, undo and redo, and Edit marks to recolour, move or delete a mark.
- Notes are saved as a small file of a few KB, never as a second copy of the file. The original is never changed.
- A file with notes shows a "notes" entry next to it in the list, and your marks stay editable. An eye hides or shows them.
- Export merges the notes with the file into a new PDF, PNG or JPG.

### Calendar

- A week of time blocks, each with a name, emoji and colour, in the hours you choose. It opens read-only; **Edit calendar** changes it.
- Blocks repeat every day, Mon–Fri, on chosen weekdays, every few days or weeks, on dates you pick, or happen once. A block can happen several times a day (five meals, each with its own time), spread evenly before or after the one you opened.
- Presets and starter sets (employed, student, free, creative) make adding blocks quick: drag a preset onto the week or click it and then the week.
- Drag to move or resize, snap to nearby blocks, select several (Ctrl+click, Shift+click, or drag a box) and move them together, in three move modes: only this block, this weekday from now on, or all days from now on.
- Each block can have a note, a topic, a web link and a pinned folder whose files go on its next blocks one by one. When a block with files is cancelled or didn't happen, its files move to the next block and every later lesson moves one block on, so nothing is lost. A topic or link can repeat for the next few blocks or go on every block from now on. Blocks of the same name made separately can share their note, topic, link and folder.
- Double-click a block to open its link, or else its first file.
- Breaks inside a block, and blocks that show as a break inside a longer one (a meal in a work day), left out of its time. They stay inside it when it is cancelled.
- Tick circles: click once for started, again for done. On a block that's already over, the circle asks: Done as planned, Done at other times, or Didn't happen. A done block shows when you really did it.
- Blocks can be finished early, moved to another day, or cancelled and brought back. Undo and redo for every change.
- Key dates (exams, homework that's due with its worksheet, birthdays) with countdown pills, also on every other screen beside the settings gear.
- Time per block: planned and actual time for each name of block by day, week or month.
- Month view and Year view, with overview tiles for the year (most active month and weekday, most-done block, hours planned and done).
- Zen view: the calendar beside a quiet pixel-art scene (Forest, Mountains or Koi, or smooth glossy scenes on the Aero theme) that follows the real time of day, with earlier evenings in winter and the real moon. With a clock, what's next, a daily calm line and box breathing.
- Almost full screen: tap Shift on the Week or Zen view to hide a little more each time (the buttons, then the parts you pick with a right-click, then the top bar), and press Z to switch between Week and Zen while they're hidden.
- A now line, and the passed part of the day under a net of lines, so you can see at a glance how much of a block is over.
- Days off (which can be hidden), a calendar start date, 12- or 24-hour time, your own time zone, and a week that starts on any day.
- A Windows notification 5 minutes before a tickable block, and when a break starts and ends, with a soft chime, while the app is open.
- Plan, presets and key dates files to move your calendar to another PC.

### Settings and appearance

- Themes: Classic, Preppy pink, Midnight, Sage, Koi, Forest, Mountains, Aero and your own, each with Light and Dark looks where it has them. Edit colours, fonts, corner roundness and overlay style live. Text contrast is checked and fixed for you.
- Day themes that fade from day to night with the sun, and a switch that dresses the app in the zen scene's theme.
- Aero glass and gloss on any theme.
- Six fonts, five of them bundled so everything works offline: Inter, Nunito, Atkinson Hyperlegible, Lora and Playfair Display, plus the system font.
- Interface size from 80% to 150%, and keyboard shortcuts you can change.
- An app folder (Documents\Bandicroc Projector at first) for your notes, filled-in worksheets and exported files, which you can move.
- All settings in one file: export everything, and import it whole or by part.
- Reset everything, choosing which app folders go to the Recycle Bin.
- A short tour the first time you open each screen, which you can show again.
- Windows installer with a Start-menu entry and a desktop shortcut, which installs over an older version and keeps your data.

### Planned features

None at the moment.

## Requirements

To use the app you only need Windows 10 or Windows 11.

To build it from the source code you also need:

- [Node.js](https://nodejs.org/) 22.13 or newer. The app is tested with Node.js 24.22.0 and npm 11.19.1.
- [Git](https://git-scm.com/) to download the code.
- About 600 MB of free disk space for the dependencies and Electron.
- An internet connection for the first install. After that the app works offline.

`npm install` downloads these for you (versions from `package.json`):

| Package | Version | Used for |
|---|---|---|
| electron | ^45.2.1 | Desktop app shell |
| electron-vite | ^6.0.0 | Build and dev server |
| vite, @vitejs/plugin-react | ^8.3.5, ^6.1.2 | Bundler |
| react, react-dom | ^19.3.1 | User interface |
| typescript | ^7.0.2 | Type checking |
| pdfjs-dist | 6.4.299 | PDF viewer |
| pdf-lib, @pdf-lib/fontkit | ^1.17.1, ^1.1.1 | Exporting PDFs with notes |
| docx-preview | ^0.4.1 | Word worksheet viewer |
| jszip | ^3.10.2 | Reading and saving Word files |
| @expo-google-fonts/inter | ^0.4.2 | Font of the text boxes in exported notes |
| @fontsource/inter, nunito, atkinson-hyperlegible, lora, playfair-display | ^5.3.0 | Bundled interface fonts |
| unicode-emoji-json | ^0.9.0 | Emoji chooser |
| electron-builder | ^26.18.0 | Windows installer |
| vitest, @xmldom/xmldom | ^5.0.5, ^0.9.12 | Tests (xmldom reads Word files in the tests) |

## Installation

### With the installer

1. Download `Bandicroc Projector Setup <version>.exe` from the [Releases page](https://github.com/fifilafufu/bandicroc.projector/releases).
2. Double-click it. It installs for your Windows user only, so it needs no admin rights, and adds a Start-menu entry and a desktop shortcut.
3. The installer is not code-signed, so Windows may show "Windows protected your PC". Click **More info**, then **Run anyway**.

To update, run the installer of the newer version. Your settings, calendar and notes stay. Uninstalling the app also keeps them.

### From the source code

1. Open PowerShell (on Windows 11 you can also use Windows Terminal).

2. Install Node.js 24 and Git with winget:

```powershell
winget install --id OpenJS.NodeJS.LTS --exact --version 24.22.0
```

```powershell
winget install --id Git.Git --exact
```

3. Close PowerShell and open it again, so it finds `node`, `npm` and `git`.

4. Download the code and install the dependencies. This also downloads Electron.

```powershell
git clone https://github.com/fifilafufu/bandicroc.projector.git
```

```powershell
cd bandicroc.projector
```

```powershell
npm install
```

5. Build the app and put a "Bandicroc Projector (dev)" shortcut on your desktop:

```powershell
npm run build
```

```powershell
npm run shortcut
```

6. Double-click **Bandicroc Projector (dev)** on your desktop to start the app.

The shortcut starts the last build from the project folder, so keep that folder where it is. After you change or download newer code, run `npm install` and `npm run build` again, or the shortcut keeps opening the old build.

### Differences between Windows 10 and Windows 11

- **winget:** Windows 11 includes it. On Windows 10, if `winget` is not found, install "App Installer" from the Microsoft Store, or download the Node.js 24 installer from [nodejs.org](https://nodejs.org/) and Git from [git-scm.com](https://git-scm.com/).
- **Terminal:** Windows 11 opens Windows Terminal by default. On Windows 10, use Windows PowerShell from the Start menu. The commands are the same.

### If PowerShell blocks npm

If PowerShell says that running scripts is disabled, use Command Prompt (`cmd`) for the npm commands instead. They work the same there.

### Other ways to run it

Start the app in development mode. It reloads when you change the code:

```powershell
npm run dev
```

Start the last build without making a shortcut:

```powershell
npm run preview
```

Check the types:

```powershell
npm run typecheck
```

Run the tests:

```powershell
npm test
```

Build the installer into the `release` folder:

```powershell
npm run dist
```

Some antivirus programs lock the files this makes and stop the build. ESET does, for example. If that happens, pause the antivirus or exclude the `release` folder, then run it again.

Remake the app icon from `build/icon-48.png`:

```powershell
npm run icon
```

## Usage

### First run: pick your materials folder

The first time you start the app, it asks for your main materials folder. Click **Choose folder** to open the folder picker, or drag the folder onto the window. The **Calendar** button is here too, so the calendar works before you pick a folder.

Each screen shows a short tour the first time you open it. Use **Next**, **Back** or **Skip**, or the arrow keys and **Esc**.

### Home

Each main folder is a card with its subfolders as category tiles, under the big **Calendar** button. Files lying right in the main folder are the first tile, named after the folder. **Add a folder…** adds another main folder.

Click **Edit** on a card to change or remove its folder, give a tile a name of your own with the pencil, or hide a tile's name with the eye. Removing a folder only takes it off Home; nothing on disk changes.

**Answer sheets** is a card of its own: **New answer sheet** starts a Word file where each part is a pasted question and your answer, headed Question or Zadanie (your choice in Settings). It saves 2 seconds after you stop typing, on Ctrl+S and when you close its tab, and the camera on a part saves it as a picture in Screenshots. The files live in `Answer sheets` in the app folder, and Word opens them too.

**Snips:** press the snip key (Ctrl+Shift+S, editable) over any program while the app is open, drag a box and let go. It's saved in `Screenshots` in the app folder and copied together with its file path, so Paint pastes the picture and an upload window's File name box pastes the path. A pop-up in the corner lets you drag the file onto an upload page, rename it or open its folder. Esc cancels.

The days-left pill beside the settings gear counts down to your nearest key date. Click it to open the Calendar, or the key date's file when it has one.

### Browse a category

Click a tile to see what's inside: folders as tiles (click to go in), then files as a list or a grid. The path bar under the title, **Back** and **Esc** step back up one level at a time.

Type in the search box (or press **Ctrl+F**) to show only the folders and files whose names hold every word you type. **Sort by** orders the files, and the arrow button turns the order round. The app remembers the order for every folder.

### Open a file

Click a file to open it. Press **Esc** or the back button to return to the list at the same place.

- **Images:** the mouse wheel zooms at the mouse, drag to move around, double-click to zoom in or back to fit.
- **PDFs:** the mouse wheel scrolls; hold **Ctrl** and scroll to zoom. Type a page number in the toolbar to jump there. The sidebar button shows or hides page thumbnails.
- **Word worksheets:** the pages show as they'd print, with zoom and **Fit**. Click **Fill in** to type your answers into the empty places and table cells. The highlighter and text colour buttons mark up the text. Your copy is saved as "<your name> <file>.docx" in "My notes" (set your name in Settings), and the "filled in" entry next to the file opens it again.

At the end of a file (on an image, on its toolbar) **Done** ticks the day's calendar block the file belongs to and goes back. If you close the app on a file, it opens there again next time.

The toolbar at the bottom fades after a moment without mouse movement and comes back when you move the mouse.

### Notes mode

Click the pencil button at the left of the viewer toolbar. A second toolbar appears at the top of the document.

- **Scroll and select:** stop drawing so you can scroll, move the image or select PDF text.
- **Pen:** draw on the page. Pick a colour and one of 3 sizes.
- **Highlighter:** on a PDF with real text, select text and the highlight covers exactly those lines. On images and scanned pages it draws freehand.
- **Text box:** click to place a box and type. Drag to move it, double-click to edit it. **Esc** or a click elsewhere finishes.
- **Eraser:** click a mark to remove it, or drag over marks. 3 sizes.
- **Edit marks:** click a mark to select it, then recolour it, drag it, press **Delete**, or double-click text to edit it.
- **Undo and redo:** the toolbar buttons, **Ctrl+Z** and **Ctrl+Y**.
- **Hold Space** to move the page instead of drawing.

Click the save button or press **Ctrl+S** to save your marks. If you try to leave with unsaved marks, the app asks whether to save, discard or cancel.

A file with notes shows two entries side by side: the original, and its **notes** version that opens it with your marks on top. The **eye** in the bottom toolbar hides or shows the notes. The **export** icon on a notes pair merges the notes with the file into a normal PDF, PNG or JPG in "Import-export notes".

Notes are matched to a file by its name and location. If you rename or move a file, it no longer finds its notes.

### Calendar

Click **Calendar** on Home. Pick **Week**, **Month**, **Year** or **Zen** at the top.

The calendar opens to look at. Click a block to see its topic, note, files, link, when it is and how much time is left; double-click it to open its link or first file. Click the circle on a tickable block to mark it started, then done. Use the arrows to go to other weeks, and **Time** to see planned and actual time per block.

Click **Edit calendar** to change things, and **Done editing** when you're finished. **Ctrl+Z** and **Ctrl+Y** undo and redo.

- **Starter sets:** the first time, the calendar asks "I'm…" and offers presets for employed, a student, free or creative. Open it again with **Starter sets** on the PRESETS line.
- **Add a block:** click empty time, or drag a preset onto the week (or click a preset and then the week). **Esc** puts the preset down.
- **Presets:** **+** makes one, double-click edits it. **Select** changes several at once. **Export…** and **Import…** save or load them as a file.
- **Change a block:** double-click it. The dialog has the block's schedule and time (Times a day, breaks, Until…), its note, topic and link (each with **Repeat for**, or **Every block from now on**), a pinned folder with **Files…**, and options: a tick circle, shows as a break, the same note, topic, link and folder for every block of this name, and save as a preset.
- **Move or resize:** drag a block, or drag its top or bottom edge. **Up** and **Down** move the selected blocks by 5 minutes (**Shift**: 15).
- **Select several:** drag a box across empty time, **Ctrl+click** to add or take off a block, **Shift+click** to select every block between two, **Ctrl+drag** to add a box of blocks.
- **Move modes:** right-click to switch what dragging a repeating block changes: only this block, this weekday from now on, or all days from now on.
- **Delete:** select a block and press **Delete**. Choose to cancel just this block (it stays crossed out and can be brought back) or delete it from a day on.
- **Late ticks:** on a block that's over and not done, the circle asks **Done as planned**, **Done at other times…** or **Didn't happen**. The details then show a **Did** line with **Change**.
- **Settings for the calendar** (bottom row): start date, the hours shown, colours, days off, Clear, and the **Plan file**.

### Key dates

Click **Key dates** to add exams, homework that's due, birthdays and the like, optionally with a time, high priority and a file. Pills above the week count down to the nearest and each high-priority key date. A key date with a time shows on the calendar on its day, and a block's schedule can end at one. **Export…** and **Import…** save or load them as a file.

### Month and Year views

**Month** shows the weeks of a month, each day listing its key dates and blocks as coloured chips, with "+N more" when they don't fit. **Year** shows twelve months of small day cells with a dash for each block, and overview tiles underneath. Click any day to open its week.

### Zen view

In the Calendar, pick **Zen 1** (the whole day) or **Zen 2** (the hours around now). The calendar sits beside a scene: **Forest**, **Mountains** or **Koi**. The scene follows the real time of day for your latitude, the sun crosses the sky, and the moon shows its real phase and rises and sets at its real times. The mirror button flips Forest and Mountains.

Tap **Shift** (on its own) to hide a little more each time: first the bar of buttons, then the clock card, the day panel, both or none, then the app's top bar; a fourth Shift brings everything back. Right-click the clock card or the day panel to choose what the second Shift hides. The Week view does the same: right-click the week's title row to choose the week title, the countdown pills, both or none. Press **Z** to switch between Week and Zen, also while the buttons are hidden.

Beside the scene are the clock, what's next, a calm line for the day and **Breathe**, a circle for box breathing with seconds you set. Blocks open and their circles work here; nothing else is edited.

### Settings and appearance

Click the gear icon at the top right.

- **Appearance:** pick a theme card and its Mode (System, Light, Dark), change its colours, fonts, corner roundness and document overlay, and see it live. Switches for following the time of day, the zen scene's theme, the document's colours, block text in the panel colour, Aero glass and gloss, and Aero zen scenes. **Import** and **Export** load or save a theme file. Interface size is here too.
- **My name** and **Put my name on my work** (off by default): on, your name starts the file name of filled-in worksheets and snips and heads answer sheets and exported PDFs; off, it's nowhere.
- **Keyboard shortcuts:** click an action and press the new key. If another action has it, the app offers **Swap**.
- **Tours:** **Show again** brings back every screen's tour.
- **Calendar:** 12- or 24-hour time, your time zone, the day weeks start on, your latitude (for sunrise and sunset), Zen nights (**Crisp** or **Balmy**), notifications, break notifications and the chime.
- **Folders:** your main folders (**Add a folder…**, **Remove**), and the app folder with **Open** and **Change…**, which moves it with everything in it.
- **All settings:** **Export…** saves everything in one file; **Import…** brings it back whole or by part, then restarts.
- **Reset everything:** tick which app folders go to the Recycle Bin (My notes, which also takes your answer sheets, Import-export notes, Import-export settings), type RESET, and the app restarts as a new install. Your original files are never touched.

### Notifications

While the app is open, a Windows notification appears 5 minutes before a tickable block, such as "Get ready for History: Mini test 1", and when a break inside a block starts and ends. Each can be turned off in Settings. Cancelled blocks stay quiet. Nothing runs when the app is closed.

### Move your calendar to another PC

1. In **Edit calendar**, click **Plan file**, then **Export…**, and save the file.
2. Bring the file to your other PC, for example on a USB stick.
3. There, open **Edit calendar**, click **Plan file**, then **Import…**, and pick the file.
4. Choose what to do with key dates and presets you don't have, then click **Replace my calendar**.

The plan file has your blocks, presets, topics, links, ticks, moved and cancelled blocks, key dates, palette, time range, start date and days off. Your main folders, notification settings and notes on files aren't in it. To move everything, use **Settings → All settings → Export…** instead.

## Keyboard shortcuts

The keys marked *editable* can be changed in **Settings → Keyboard shortcuts**. The table shows their default keys.

| Key | Where | Action |
|---|---|---|
| Esc | Category screen, viewer | Go back |
| Alt+Left (editable) | Category screen, viewer, calendar | Go back |
| Ctrl+F | Category screen | Search this folder |
| Esc | Search box | Empty it, then leave it |
| Esc | Dialogs | Close the dialog on top |
| Right arrow or Enter | Tour | Next |
| Left arrow | Tour | Back |
| Esc | Tour | Skip the tour |
| + or = (editable) | Viewer | Zoom in |
| - (editable) | Viewer | Zoom out |
| 0 (editable) | Viewer | Fit to window |
| 1 (editable) | Viewer | Actual size (100%) |
| Arrow keys | Image viewer | Move the image |
| Mouse wheel | Image viewer | Zoom at the mouse |
| Ctrl+mouse wheel | PDF viewer | Zoom at the mouse |
| Enter | PDF page number box | Jump to the typed page |
| Ctrl+C | PDF viewer | Copy selected text |
| Space, hold (editable) | Notes mode | Move the page instead of drawing |
| Ctrl+Z (editable) | Notes mode, calendar | Undo |
| Ctrl+Y or Ctrl+Shift+Z (editable) | Notes mode, calendar | Redo |
| Ctrl+S (editable) | Notes mode | Save your notes |
| Delete or Backspace | Edit marks tool | Remove the selected mark |
| Esc | Text box | Finish typing |
| Esc | Calendar | Let go of the selected blocks or picked preset, or go back |
| Enter | Calendar | Open the focused block |
| Double-click | Calendar, Zen | Open a block's link or first file |
| Delete | Edit calendar | Delete the selected blocks |
| Up / Down | Edit calendar | Move the selected blocks 5 minutes (Shift: 15) |
| Ctrl+click, Shift+click | Edit calendar | Add a block to the selection, or select a range |
| Ctrl+drag | Edit calendar | Add a box of blocks to the selection |
| Right-click | Edit calendar | Switch the move mode |
| Shift, tapped on its own | Calendar (Week), Zen | Hide a little more: the buttons, then what you picked, then the top bar; a fourth tap shows all |
| Right-click | Week title row, Zen clock card or day panel | Choose what the second Shift hides |
| Z (editable) | Calendar (Week), Zen | Switch between Week and Zen |

## Where data is stored

In `%APPDATA%\BandicrocProjector\`:

- **settings.json:** your main folders and the names and eyes set on them, file order, theme and mode, interface size, shortcuts, calendar view and settings (time format, time zone, week start, time range, start date, days off, palette), zen scene and breathing, what the second Shift hides, latitude, notifications, tours seen, your name, the file you were on, and the window position. If you delete it, the app starts again with the first-run screen.
- **themes.json:** your own themes and your edits of the built-in ones.
- **blocks.json:** time blocks (with their notes, links, topics, pinned folders and breaks) and presets.
- **classes.json:** what's set on single blocks: topics, links, files, ticks and when you did them, moved and cancelled blocks.
- **goals.json:** your key dates.
- **notes-index.json:** each original file, its notes and the last edit date.

The app folder (`Documents\Bandicroc Projector` until you move it in Settings) holds:

- **My notes:** per main folder, mirroring its folders: your marks as `<file name>.marks.json` files, and your filled-in Word worksheets.
- **Import-export notes:** exported copies merged with their notes.
- **Import-export settings:** where plan, presets, key dates, theme and all-settings files go by default.
- **Answer sheets:** the Word files you typed in the app.
- **Screenshots:** your snips.

The app folder is never inside or around a main folder. The app never changes, moves or deletes your original files; it only reads the PDF, PNG, JPG and Word files inside your main folders.

## Project structure

```
bandicroc.projector/
  electron/                 Main process (Node.js side of the app)
    main.ts                 Window, read-only file access, messages from the UI
    preload.ts              Safe bridge that gives the UI a small set of functions
    files.ts                Lists categories and PDF/PNG/JPG/DOCX files in the main folders
    watch.ts                Watches the main folders for changes
    store.ts                Reads and writes the data files safely
    notes.ts                Saves notes, exports and filled-in worksheets into the app folder only
    appFolder.ts            The app folder: where it is, and moving it
    exportFolder.ts         Where exported files start
    backup.ts               The all-settings file
    reminders.ts            Windows notifications
    plan.ts                 Plan, presets and key dates files
    themes.ts               Theme files and the theme served before the window paints
    windowState.ts          The window's place and size
    reset.ts                Reset everything
  shared/                   Code used by both the main process and the UI
    types.ts, api.ts        Data types, and the functions the UI can call
    blocks.ts, classes.ts   Time blocks, schedules and single blocks
    series.ts               A block and the parts it was split into
    folders.ts              Pinned folders and their files on blocks
    timeSpent.ts            Time per block
    year.ts                 The Year view and its overview tiles
    goals.ts                Key dates
    clock.ts                12/24-hour time and the chosen time zone
    docx.ts                 Filling in Word worksheets
    docTheme.ts             Colours read from a document
    theme.ts, finish.ts     Theme engine and the Aero gloss
    sun.ts, moon.ts, zen.ts The sun clock, the real moon and the zen scenes
    backup.ts, plan.ts      The all-settings and plan file formats
    ...                     And smaller helpers (fonts, colours, shortcuts, tours, sorting)
  src/                      User interface (React)
    app/                    Screen switching, keys, the dev clock and the chime
    screens/                First run, Home, Category, Calendar and Viewer screens
    calendar/               Week, Month, Year and Zen views, block and key date dialogs, presets
      pixel/, aero/         The pixel-art and the glossy Aero zen scenes
    viewer/                 Image, PDF and Word viewers, thumbnails, worksheet filling
    annotate/               Notes mode: toolbar, tools, undo, saving and exporting notes
    components/             Top bar, dialog, toast, time box, time zone picker, icons
    dialogs/                Settings, Appearance, shortcuts, All settings and Reset dialogs
    tour/                   First-use spotlight tours
    styles/, theme/         Styles, colour tokens and bundled font faces
  tests/                    Unit tests (Vitest)
  build/                    App icon (icon.ico, made from icon-48.png)
  docs/                     Full screen spec and looks, architecture, zen scenes, history
  scripts/                  Desktop shortcut, icon and font face makers
  electron.vite.config.ts   Build settings, bundles pdf.js fonts for offline use
  package.json              Scripts and dependencies
  SPEC.md, VISUALS.md       What the app does, and its visual rules
  PLAN.md                   Build steps and their status
  LICENSE, NOTICE           Proprietary licence (all rights reserved), copyright
  THIRD-PARTY-LICENSES.txt  Licences of the bundled libraries and fonts
```

## Limitations

The app does not and will not:

- Edit or overwrite your original files. Word worksheets are filled in as a copy.
- Open file types other than PDF, PNG, JPG (`.jpg`, `.jpeg`) and Word (`.docx`). Pages files aren't supported.
- Draw on Word worksheets: their marks are highlights and text colours, which stay in place in Word.
- Download materials from a school website. You add files to the folder yourself.
- Sync to the cloud, use accounts or share files. A plan or all-settings file you carry to your other PC yourself is the way to move your data.
- Run on mobile, Mac or Linux.
- Recognise text in scanned files (no OCR).
- Send notifications while it's closed. Nothing runs in the background.

## Reporting bugs

Open an issue at [github.com/fifilafufu/bandicroc.projector/issues](https://github.com/fifilafufu/bandicroc.projector/issues). Include:

- Your Windows version (10 or 11).
- What you did, what you expected, and what happened instead.
- The type of file involved (PDF, PNG, JPG or Word), if any.

## License

Copyright (c) 2026 fifilafufu. All rights reserved. This is proprietary software, not open source: it may be installed and used for testing only by people who received it directly from the author, and may not be copied, modified, redistributed or sold. See [LICENSE](LICENSE) and [NOTICE](NOTICE). The bundled libraries and fonts keep their own licences, listed in [THIRD-PARTY-LICENSES.txt](THIRD-PARTY-LICENSES.txt).
