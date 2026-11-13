# Bandicroc Projector

A Windows 10 and Windows 11 desktop app that shows any folder of PDFs and images (PNG, JPG) as clear categories, opens them in a built-in viewer with notes, and plans your week on a calendar. It's made mainly for finding and working on class materials faster than in Windows Explorer and the browser.

Version 1.0.0. Everything in the plan is built; the one idea still open is listed under Planned features.

## Features

- Pick your class materials folder once, with a folder picker or by dragging it onto the window. The app remembers it.
- The folder path stays hidden as dots until you click the eye next to it, so it is not visible when you share your screen.
- Home screen shows each subfolder as a category tile with its number of PDF, PNG and JPG files.
- Category screen lists the files in a list or a grid. Folders inside a category show as their own sections.
- Only `.pdf`, `.png`, `.jpg` and `.jpeg` files are shown. Other files and empty folders are hidden.
- The file lists update by themselves when you add, remove or rename files in the folder.
- If the folder is moved or deleted, the app says so and lets you pick it again.
- Any file opens in two clicks from Home: category tile, then file.
- Image viewer for PNG and JPG: opens fitted to the window, zoom from 25% to 400%, drag to move, Fit and 100% buttons.
- PDF viewer: draws pages only when they are near the screen, so long PDFs open fast. Zoom from 25% to 400%, selectable and copyable text, page number box to jump to a page.
- Page thumbnails sidebar in the PDF viewer. You can show or hide it, and the app remembers your choice.
- Damaged, missing or password-protected files show a message instead of a blank screen.
- Test mode: draw and write on any PDF, PNG or JPG with a pen, a highlighter and text boxes. Marks stay on the same spot at every zoom level.
- Highlighter that snaps to the selected text on PDFs, and draws freehand on images and scanned pages. Text under a highlight stays readable.
- Eraser in 3 sizes, undo and redo, and an Edit marks tool to recolour, move or delete a mark you already made.
- Notes are saved as a small file of a few KB, not as a second copy of the file. The original is never changed.
- A file with notes shows a "notes" entry right next to it in the list, and your marks stay editable.
- An eye button in the viewer hides or shows the notes.
- Export merges the notes with the file into a new PDF, PNG or JPG in the `My notes` folder.
- The app warns you before you leave a file or close the app with unsaved marks.
- Weekly calendar with time blocks that have a name, emoji and colour, in a time range you choose.
- Blocks repeat on a schedule: on chosen weekdays, every few days or every few weeks, for a set period. One gap of an "every few weeks" block can be longer. A block can also be a one-time occasion.
- Presets make adding blocks quick: drag one onto the calendar or click it and then click the calendar.
- Starter sets: the first time the Calendar opens it asks whether you're employed, a student, free or creative, and offers ready presets for that, with the usual ones ticked. You can change a preset's length before adding it, or give several the same length, colour or lesson setting at once.
- Select several presets to change them together or delete them, and export or import your presets as a file.
- The calendar opens to look at. Everything that changes it only shows after you click **Edit calendar**.
- Drag blocks to move or resize them, and drag across the calendar to select several and move them together.
- Three move modes, switched with a right-click: only this class, this weekday from now on, or all days from now on.
- Each class can have its own topic, can be moved to another day or cancelled, and shows how long it takes and how much time is left while it's under way.
- Blocks that count as lessons have a circle you click to mark them not started, started or done.
- Goals with a date, shown as pills with the days left, on Home too. A goal with a start and end time also shows on the calendar in an alert colour, and a block's schedule can end at a goal.
- Export and import your goals as a goals file, and clear all goals at once.
- Colour palettes for the calendar, which also set the accent colour of the whole app.
- A line across the week shows the time right now, and what has passed is dimmed.
- Days off, skipped by blocks that repeat every few days.
- A calendar start date, with a quiet blank area before it.
- A Windows notification 5 minutes before a lesson while the app is open. You can turn it off in Settings.
- Plan file: export your whole calendar as one file and import it on another PC.
- Zen view: the calendar beside a quiet pixel-art scene (Forest, Mountains or Koi) that follows the real time of day, with earlier and longer evenings in winter. The moon shows its real phase and rises and sets at its real times. With a clock, what's next, a daily calm line and box breathing. Zen 1 shows the day, Zen 2 the hours around now.
- Settings: interface size from 80% to 150%, the main folder, your latitude for the sun and moon, warm or cool zen nights, notifications, and Reset everything.
- Keyboard shortcuts you can change, with a warning when two actions want the same key and a Swap button.
- Appearance: themes (Classic, Preppy pink, Midnight, Sage, Koi, Forest, Mountains and your own), with your own colours, fonts, corner roundness and overlay style. Text contrast is checked and fixed for you.
- Day themes that fade from day to night with the sun, and a switch that dresses the app in the zen scene's theme while zen is open.
- Export and import a theme as a file.
- Five fonts bundled, so everything works offline: Inter, Nunito, Atkinson Hyperlegible, Lora and Playfair Display.
- A short tour the first time you open each screen, which you can show again from Settings.
- Classic follows the Windows light or dark app mode, also while the app is running.
- The app's own icon: the bandicroc in pixel art.
- Windows installer with a Start-menu entry and a desktop shortcut.

### Planned features

These are ideas, not built yet:

- Pinned folders: pin a folder of materials to a block, and each class gets the next file as its topic and opens it.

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
| vite | ^8.3.5 | Bundler |
| react, react-dom | ^19.3.1 | User interface |
| typescript | ^7.0.2 | Type checking |
| pdfjs-dist | 6.4.299 | PDF viewer |
| pdf-lib, @pdf-lib/fontkit | ^1.17.1, ^1.1.1 | Exporting PDFs with notes |
| @expo-google-fonts/inter | ^0.4.2 | Font of the text boxes in exported notes |
| @fontsource/inter, nunito, atkinson-hyperlegible, lora, playfair-display | ^5.3.0 | Bundled interface fonts |
| unicode-emoji-json | ^0.9.0 | Emoji chooser |
| electron-builder | ^26.18.0 | Windows installer |
| vitest | ^5.0.5 | Tests |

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

The first time you start the app, it asks for your main class materials folder. Click **Choose folder** to open the folder picker, or drag the folder onto the window. If you drop a single file instead of a folder, the app tells you and waits.

The app remembers the folder. You can change it later with **Change folder** on the Home screen or in **Settings** (gear icon, top right). The folder path shows as dots until you click the eye next to it.

The **Calendar** button is on this screen too, so the calendar works before you pick a folder, or when the folder can't be found.

Each screen shows a short tour the first time you open it. Use **Next**, **Back** or **Skip**, or the arrow keys and **Esc**.

### Browse categories

Each subfolder of your main folder is a category tile on the Home screen, below the big **Calendar** button. The number on a tile counts all PDF, PNG and JPG files in it, also those in folders inside it.

Click a tile to see its files. Use the list and grid buttons to switch views; the app remembers your choice. Files directly in the category come first, then one section per folder inside it.

### Open a file

Click a file to open it in the viewer. Press **Esc** or click the back button to return to the list at the same scroll position.

- **Images:** the image opens fitted to the window. Scroll the mouse wheel to zoom at the mouse, drag to move around, double-click to zoom in or back to fit.
- **PDFs:** the mouse wheel scrolls. Hold **Ctrl** and scroll to zoom. Type a page number in the toolbar and press Enter to jump there. Click the sidebar button to show or hide page thumbnails, and click a thumbnail to go to that page. You can select text and copy it with **Ctrl+C**.

The toolbar at the bottom fades after a moment without mouse movement and comes back when you move the mouse.

### Test mode

Click the pencil button at the left of the viewer toolbar to start test mode. A second toolbar appears at the top of the document.

- **Scroll and select:** stop drawing so you can scroll, move the image or select PDF text. Your marks stay visible.
- **Pen:** draw on the page. Pick a colour and one of 3 sizes.
- **Highlighter:** on a PDF with real text, select text and the highlight covers exactly those lines. On images and scanned pages it draws freehand. Pick one of 5 colours. The 3 sizes are for freehand drawing.
- **Text box:** click to place a box and type. Drag to move it and double-click to edit it while this tool is picked. Press **Esc** or click elsewhere to finish.
- **Eraser:** click a mark to remove it, or drag to remove everything you pass over. It comes in 3 sizes.
- **Edit marks:** click a mark to select it. Then pick a colour, drag to move it, press **Delete** to remove it, or double-click text to edit it.
- **Undo and redo:** use the toolbar buttons, **Ctrl+Z** and **Ctrl+Y**. One eraser drag counts as one step.
- **Hold Space** while a drawing tool is active to move the page instead of drawing.
- Click the **X** on the top toolbar, or the pencil button again, to leave test mode.

### Notes

Click the save button in the test-mode toolbar or press **Ctrl+S** to save your marks. They go into a small file of a few KB in the `My notes` folder, so notes do not double the space a file takes. If you try to leave with unsaved marks, the app asks whether to save, discard or cancel.

A file with notes shows two entries side by side in the list: the original on the left and its **notes** version on the right. The notes version opens the original with your marks on top, and you can keep editing them. The original entry opens the clean file. If you save from there, the app first asks whether to replace your notes.

Click the **eye** in the bottom toolbar to hide or show the notes on the page. It only shows when the file has marks.

Click the **export** icon on the far right of a notes pair to merge the notes with the file. The result is a normal PDF, PNG or JPG in `My notes` that any program can open. Exporting again replaces it. An export is a snapshot, so later edits need a new export.

Notes are matched to a file by its name and location. If you rename or move a file, it no longer finds its notes.

Copies saved by an earlier version have their marks baked in. They stay in a `.base` file, and those old marks can't be edited, but new marks go on top and stay editable.

### Calendar

Click **Calendar** on the Home screen, or the days-left pill at the top right when you have a goal.

The calendar opens to look at. Click a block to see its topic, when it is, how long it takes and how much time is left while it's under way. Click the circle on a lesson to mark it started, then done, then not started again. Use the arrows to go to other weeks.

Click **Edit calendar** to change things, and **Done editing** when you're finished.

- **Starter sets:** the first time, the calendar asks "I'm…" and shows the presets for employed, a student, free or creative, with the usual ones ticked. Untick what you don't need, double-click a chip to change its length first, or use **Select** to change several at once. If you already have presets, choose **Replace** or **Add to mine**. Open it again with **Starter sets** on the PRESETS line.
- **Add a block:** click empty time, or drag a preset onto the calendar. You can also click a preset and then click the calendar. Press **Esc** to put the preset down.
- **Presets:** the **+** makes a new one and double-clicking one edits it. A block takes its colour from the preset with its name, and changing a preset's name or emoji changes every block of that name. **Select** on the PRESETS line picks several presets to give them the same length, colour or lesson setting, or to delete them; their blocks stay. **Export…** and **Import…** save or load your presets as a file.
- **Change a block:** double-click it to set its name, schedule, topic and whether it counts as a lesson, or to move or cancel one class.
- **Move or resize:** drag a block, or drag its top or bottom edge. Drag across empty time to select several blocks, then drag one of them to move them all.
- **Move modes:** right-click to switch what dragging a repeating block changes. The line at the bottom says which mode is on: only this class, this weekday from now on, or all days from now on. Classes that already happened stay.
- **Delete:** select a block and press **Delete**. You can cancel just this class, which stays crossed out and can be brought back, or remove all classes.
- **Calendar starts:** days before this date stay blank and send no notifications. Nothing is deleted.
- **From and To:** the hours the calendar shows.
- **Clear:** removes every block after asking. Presets and goals stay.
- **Colours:** picks the palette, and the colour of each preset. The palette also sets the accent colour of the app.
- **Days off:** the weekdays that "every few days" skips.

### Goals

In **Edit calendar**, click **Goals** to add, change or delete one. Above the week, pills show the days left to the nearest goal and to each high-priority goal, and clicking one shows all goals.

In the Goals dialog, **Export…** saves your goals to a file. **Import…** (in Edit calendar) shows the goals in a file, then **Replace mine** or **Add to mine**; Add skips a goal you already have with the same name and date. **Clear all** deletes every goal after asking.

A goal with a start and end time also shows on the calendar on its date. A block's schedule can end at a goal, and then moves with it: on the goal's day, only a class that's over when the goal starts still happens.

### Zen view

In the Calendar, pick **Zen 1** (the whole day) or **Zen 2** (two hours before and after now) next to **Week**. The calendar sits beside a pixel-art scene: pick **Forest**, **Mountains** or **Koi**. The scene follows the real time of day for your latitude, so winter evenings come earlier. The sun crosses the sky, and the moon shows its real phase and rises and sets at its real times, so some nights have no moon and it can show by day as a pale disc. The mirror button flips Forest and Mountains left to right.

Beside the scene are the clock, what's next, a calm line for the day and **Breathe**: a circle for box breathing. The button next to it sets the seconds of each side (1 to 20; a hold can be 0). Click a block to see it and click a lesson's circle to mark it; nothing else is edited here. Zen stays open until you pick **Week**.

### Settings and appearance

Click the gear icon at the top right. Each row has its own button:

- **Appearance:** pick a theme card, change its colours, fonts, corner roundness and overlay style, and see it live. **Save**, **Save as new**, **Reset to my saved theme** or **Reset to default**. Light themes can follow the time of day, and "Theme follows the zen scene" wears the Koi, Forest or Mountains theme while zen is open. **Import** and **Export** load or save a theme file. Interface size is here too.
- **Calendar:** your latitude in °N (it sets sunrise and sunset for the scenes and day themes), Zen nights (**Crisp** cool and deep blue, or **Balmy** warm with a violet dusk), and notifications.
- **Keyboard shortcuts:** click an action and press the new key. If another action has that key, the app says so and offers **Swap**.
- **Tours:** **Show again** brings back every screen's tour.
- **Main folder:** **Change…** picks another folder.
- **Reset everything:** type RESET to delete all app data and move the `My notes` folders to the Recycle Bin; the app then restarts as a new install. Your original files are never touched.

### Notifications

While the app is open, a Windows notification appears 5 minutes before a lesson, such as "Get ready for History: Mini test 1". Blocks that don't count as lessons and cancelled classes stay quiet. Turn it off in **Settings** (gear icon, top right). Nothing runs when the app is closed.

### Move your calendar to another PC

1. In **Edit calendar**, click **Plan file** at the bottom right, then **Export…**, and choose where to save the file.
2. Bring the file to your other PC, for example on a USB stick.
3. There, open **Edit calendar**, click **Plan file**, then **Import…**, and pick the file.
4. The app says how many blocks and goals the file has. Click **Replace my calendar**.

The file has your blocks, presets, topics, done marks, moved and cancelled classes, goals, palette, time range, start date and days off. Importing replaces the calendar there and can't be undone. Your presets on that PC stay, and the app asks whether to add the plan's presets you don't have; if you say no, their blocks are left out. Each PC keeps its own main folder and notification setting. Your notes on files aren't in the plan file: copy the `My notes` folder for those.

## Keyboard shortcuts

The keys marked *editable* can be changed in **Settings → Keyboard shortcuts**. The table shows their default keys.

| Key | Where | Action |
|---|---|---|
| Esc | Category screen, viewer | Go back |
| Alt+Left (editable) | Category screen, viewer, calendar | Go back |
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
| Shift+mouse wheel | Image viewer | Move the image sideways |
| Ctrl+mouse wheel | PDF viewer | Zoom at the mouse |
| Enter | PDF page number box | Jump to the typed page |
| Ctrl+C | PDF viewer | Copy selected text |
| Space, hold (editable) | Test mode | Move the page instead of drawing |
| Ctrl+Z (editable) | Test mode | Undo |
| Ctrl+Y or Ctrl+Shift+Z (editable) | Test mode | Redo |
| Ctrl+S (editable) | Test mode | Save your notes |
| Delete or Backspace | Edit marks tool | Remove the selected mark |
| Esc | Text box | Finish typing |
| Esc | Calendar | Go back, or let go of the selected block or picked preset first |
| Delete | Edit calendar | Delete the selected blocks |
| Enter | Calendar | Open the focused block |
| Right-click | Edit calendar | Switch the move mode |

## Where data is stored

- **Settings:** `%APPDATA%\BandicrocProjector\settings.json`. It holds the main folder path, list or grid view, whether the PDF thumbnails sidebar is shown, the theme and mode, interface size, keyboard shortcuts, calendar view, zen scene, zoom, nights and mirroring, breathing seconds, latitude, which tours you've seen, the calendar's time range, start date, days off and palette, and whether notifications are on. If you delete this file, the app starts again with the first-run screen.
- **Themes:** `%APPDATA%\BandicrocProjector\themes.json`, with your own themes and your edits of the built-in ones.
- **"My notes" folder:** a folder next to your main folder, not inside it, with the same category structure. Your notes are in `<file name>.marks.json` files, and exports use the same name as the original. Older copies with baked-in marks also have a `.base` file. You can delete an export, but keep the `.marks.json` and `.base` files, because they are your notes.
- **Annotation index:** `%APPDATA%\BandicrocProjector\notes-index.json`, listing each original file, its notes and the last edit date.
- **Time blocks and presets:** `%APPDATA%\BandicrocProjector\blocks.json`, also whether the starter sets have been offered.
- **Classes:** `%APPDATA%\BandicrocProjector\classes.json`, with what's set on single classes: topics, started and done marks, moved and cancelled classes.
- **Goals:** `%APPDATA%\BandicrocProjector\goals.json`.
- **Plan, presets, goals and theme files:** saved only where you choose when you export. The app doesn't keep them.

The app never changes, moves or deletes your original files. It only reads PDF, PNG and JPG files inside your main folder, and refuses any other file.

## Project structure

```
bandicroc.projector/
  electron/                 Main process (Node.js side of the app)
    main.ts                 Window, read-only file access, messages from the UI
    preload.ts              Safe bridge that gives the UI a small set of functions
    files.ts                Lists categories and PDF/PNG/JPG files in the main folder
    watch.ts                Watches the main folder for changes
    store.ts                Reads and writes the settings, calendar and notes index safely
    notes.ts                Saves notes and exports into "My notes" only
    reminders.ts            Windows notifications before a lesson
    plan.ts                 Exports and imports plan, presets and goals files
    themes.ts               Theme files and the theme served before the window paints
    reset.ts                Reset everything
  shared/                   Types used by both the main process and the UI
    api.ts                  The functions the UI can call
    types.ts                Settings, categories, file entries and calendar data
    blocks.ts               Time blocks and presets
    classes.ts              Schedules and single classes
    colors.ts               Block palettes and accent colours
    fonts.ts                The bundled fonts
    goals.ts                Goals, blocks that end at them, and goals files
    lessons.ts              Dates and started and done marks
    moon.ts                 The real moon: phase, rising and setting
    pixel.ts                Colour blending for the pixel-art scenes
    plan.ts                 What a plan file holds, and checking one
    presets.ts              Starter sets and presets files
    reminders.ts            Which notifications are due
    shortcuts.ts            Editable keyboard shortcuts and conflicts
    sun.ts                  Sunrise, sunset and the sun clock
    theme.ts                Theme engine: colours from four, with contrast fixes
    tours.ts                Which tours exist and which were seen
    week.ts                 Weeks and hours
    zen.ts                  Zen scene colours, sun and moon on the arc, koi, breathing
  src/                      User interface (React)
    index.html              Page the app window loads
    main.tsx                Starts the React app
    app/                    Screen switching and folder refresh
    screens/                First run, Home, Category, Calendar and Viewer screens
    calendar/               Week grid, zen view, presets, starter sets, block, goal, colour and plan file dialogs
      pixel/                Pixel-art scenes: sky, land, forest, mountains, koi pond
    viewer/                 Image viewer, PDF viewer, thumbnails, zoom maths
    annotate/               Test mode: toolbar, tools, undo, saving and exporting notes
    components/             Top bar, dialog, toast, hidden path, days-left pill and icons
    dialogs/                Settings, Appearance, keyboard shortcuts and Reset dialogs
    tour/                   First-use spotlight tours
    styles/                 Base, component and zen styles
    theme/                  Colour tokens and bundled font faces
  tests/                    Unit tests (Vitest)
  build/                    App icon (icon.ico, made from icon-48.png)
  docs/                     Zen scene notes and the history of finished steps
  scripts/
    make-shortcut.mjs       Creates the desktop shortcut
    make-icon.mjs           Makes icon.ico from icon-48.png
    make-fonts-css.mjs      Makes the font faces for the bundled fonts
  electron.vite.config.ts   Build settings, bundles pdf.js fonts for offline use
  package.json              Scripts and dependencies
  SPEC.md                   What the app is for and what it does
  VISUALS.md                Visual design rules
  PLAN.md                   Build steps and their status
  LICENSE                   Apache License 2.0
  NOTICE                    Copyright and attribution
  THIRD-PARTY-LICENSES.txt  Licences of the bundled libraries and fonts
```

## Limitations

The app does not and will not:

- Edit or overwrite your original files.
- Open file types other than PDF, PNG and JPG (`.jpg` and `.jpeg`).
- Download materials from your school website. You add files to the folder yourself.
- Sync to the cloud, use accounts or share files. A plan file you carry to your other PC yourself is the only way to move a calendar.
- Run on mobile, Mac or Linux.
- Recognise text in scanned files (no OCR).
- Send notifications while it's closed. Nothing runs in the background.

## Reporting bugs

Open an issue at [github.com/fifilafufu/bandicroc.projector/issues](https://github.com/fifilafufu/bandicroc.projector/issues). Include:

- Your Windows version (10 or 11).
- What you did, what you expected, and what happened instead.
- The type of file involved (PDF, PNG or JPG), if any.

## License

Licensed under the Apache License 2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE). The bundled libraries and fonts keep their own licences, listed in [THIRD-PARTY-LICENSES.txt](THIRD-PARTY-LICENSES.txt).
