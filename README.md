# Bandicroc Projector

A Windows 10 and Windows 11 desktop app that shows any folder of PDFs and images (PNG, JPG) as clear categories and opens them in a built-in viewer, made mainly for finding and reading class materials faster than in Windows Explorer and the browser.

The app is still being built. This README describes what works today. Everything else is marked as planned.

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
- Windows installer with a Start-menu entry and a desktop shortcut.
- Follows the Windows light or dark app mode, also while the app is running.

### Planned features

These are in the plan but not built yet:

- Calendar with daily lessons that you can mark as done.
- A goal with a target date, days left, lessons done and a progress bar.
- Settings for interface size and keyboard shortcuts.
- Appearance settings with extra themes, colours and fonts.
- The app's own icon.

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
| @expo-google-fonts/inter | ^0.4.2 | Font of the text boxes |
| electron-builder | ^26.18.0 | Windows installer |
| vitest | ^5.0.5 | Tests |

## Installation

### With the installer

1. Download `Bandicroc Projector Setup <version>.exe` from the [Releases page](https://github.com/fifilafufu/bandicroc.projector/releases).
2. Double-click it. It installs for your Windows user only, so it needs no admin rights, and adds a Start-menu entry and a desktop shortcut.
3. The installer is not code-signed, so Windows may show "Windows protected your PC". Click **More info**, then **Run anyway**.

To update, run the installer of the newer version. Your settings and notes stay. Uninstalling the app also keeps them.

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

The shortcut starts the app from the project folder, so keep that folder where it is. After you download a newer version of the code, run `npm install` and `npm run build` again.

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

Run the tests:

```powershell
npm test
```

Build the installer into the `release` folder:

```powershell
npm run dist
```

Some antivirus programs lock the files this makes and stop the build. ESET does, for example. If that happens, pause the antivirus or exclude the `release` folder, then run it again.

## Usage

### First run: pick your materials folder

The first time you start the app, it asks for your main class materials folder. Click **Choose folder** to open the folder picker, or drag the folder onto the window. If you drop a single file instead of a folder, the app tells you and waits.

The app remembers the folder. You can change it later with **Change folder** on the Home screen or in **Settings** (gear icon, top right). The folder path shows as dots until you click the eye next to it.

### Browse categories

Each subfolder of your main folder is a category tile on the Home screen. The number on a tile counts all PDF, PNG and JPG files in it, also those in folders inside it.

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

### Calendar and goal

Planned. Not built yet.

## Keyboard shortcuts

| Key | Where | Action |
|---|---|---|
| Esc | Category screen, viewer | Go back |
| Alt+Left | Category screen, viewer | Go back |
| Esc | Settings dialog | Close the dialog |
| + or = | Viewer | Zoom in |
| - | Viewer | Zoom out |
| 0 | Viewer | Fit to window |
| 1 | Viewer | Actual size (100%) |
| Arrow keys | Image viewer | Move the image |
| Mouse wheel | Image viewer | Zoom at the mouse |
| Shift+mouse wheel | Image viewer | Move the image sideways |
| Ctrl+mouse wheel | PDF viewer | Zoom at the mouse |
| Enter | PDF page number box | Jump to the typed page |
| Ctrl+C | PDF viewer | Copy selected text |
| Space (hold) | Test mode | Move the page instead of drawing |
| Ctrl+Z | Test mode | Undo |
| Ctrl+Y or Ctrl+Shift+Z | Test mode | Redo |
| Ctrl+S | Test mode | Save your notes |
| Delete or Backspace | Edit marks tool | Remove the selected mark |
| Esc | Text box | Finish typing |

Editable shortcuts are planned.

## Where data is stored

- **Settings:** `%APPDATA%\BandicrocProjector\settings.json`. It holds the main folder path, list or grid view, and whether the PDF thumbnails sidebar is shown. If you delete this file, the app starts again with the first-run screen.
- **"My notes" folder:** a folder next to your main folder, not inside it, with the same category structure. Your notes are in `<file name>.marks.json` files, and exports use the same name as the original. Older copies with baked-in marks also have a `.base` file. You can delete an export, but keep the `.marks.json` and `.base` files, because they are your notes.
- **Annotation index:** `%APPDATA%\BandicrocProjector\notes-index.json`, listing each original file, its notes and the last edit date.
- **Lessons and goal (planned):** `%APPDATA%\BandicrocProjector\lessons.json` and `%APPDATA%\BandicrocProjector\goal.json`.

The app never changes, moves or deletes your original files. It only reads PDF, PNG and JPG files inside your main folder, and refuses any other file.

## Project structure

```
bandicroc.projector/
  electron/                 Main process (Node.js side of the app)
    main.ts                 Window, read-only file access, messages from the UI
    preload.ts              Safe bridge that gives the UI a small set of functions
    files.ts                Lists categories and PDF/PNG/JPG files in the main folder
    watch.ts                Watches the main folder for changes
    store.ts                Reads and writes settings.json and the notes index safely
    notes.ts                Saves notes and exports into "My notes" only
  shared/                   Types used by both the main process and the UI
    api.ts                  The functions the UI can call
    types.ts                Settings, categories and file entries
  src/                      User interface (React)
    index.html              Page the app window loads
    main.tsx                Starts the React app
    app/                    Screen switching and folder refresh
    screens/                First run, Home, Category and Viewer screens
    viewer/                 Image viewer, PDF viewer, thumbnails, zoom maths
    annotate/               Test mode: toolbar, tools, undo, saving and exporting notes
    components/             Top bar, dialog, toast, hidden path and icons
    dialogs/                Settings dialog
    styles/                 Base and component styles
    theme/                  Colour tokens for light and dark
  tests/                    Unit tests (Vitest)
  scripts/
    make-shortcut.mjs       Creates the desktop shortcut
  electron.vite.config.ts   Build settings, bundles pdf.js fonts for offline use
  package.json              Scripts and dependencies
  SPEC.md                   What the app is for and what it does
  VISUALS.md                Visual design rules
  PLAN.md                   Build steps and their status
  LICENSE                   Apache License 2.0
  NOTICE                    Copyright and attribution
  THIRD-PARTY-LICENSES.txt  Licences of the bundled libraries and font
```

## Limitations

The app does not and will not:

- Edit or overwrite your original files.
- Open file types other than PDF, PNG and JPG (`.jpg` and `.jpeg`).
- Download materials from your school website. You add files to the folder yourself.
- Sync to the cloud, use accounts or share files.
- Run on mobile, Mac or Linux.
- Recognise text in scanned files (no OCR).
- Send reminders or notifications.

## Reporting bugs

Open an issue at [github.com/fifilafufu/bandicroc.projector/issues](https://github.com/fifilafufu/bandicroc.projector/issues). Include:

- Your Windows version (10 or 11).
- What you did, what you expected, and what happened instead.
- The type of file involved (PDF, PNG or JPG), if any.

## License

Licensed under the Apache License 2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE). The bundled libraries and the Inter font keep their own licences, listed in [THIRD-PARTY-LICENSES.txt](THIRD-PARTY-LICENSES.txt).
