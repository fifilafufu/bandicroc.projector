# Bandicroc Projector

A Windows 10 and Windows 11 desktop app that shows any folder of PDFs and images (PNG, JPG) as clear categories and opens them in a built-in viewer, made mainly for finding and reading class materials faster than in Windows Explorer and the browser.

The app is still being built. This README describes what works today. Everything else is marked as planned.

## Features

- Pick your class materials folder once, with a folder picker or by dragging it onto the window. The app remembers it.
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
- Test mode (started): a floating toolbar with a pen in 5 colours and 3 sizes. Strokes stay on the same spot at every zoom level. Hold Space to move the page while the pen is active.
- Follows the Windows light or dark app mode, also while the app is running.

### Planned features

These are in the plan but not built yet:

- Highlighter, text boxes, eraser, and undo/redo in test mode.
- Saving an annotated copy into a "My notes" folder, with a "has notes" marker in the file list.
- Calendar with daily lessons that you can mark as done.
- A goal with a target date, days left, lessons done and a progress bar.
- Settings for interface size and keyboard shortcuts.
- Appearance settings with extra themes, colours and fonts.
- A Windows installer with a Start-menu entry.

## Requirements

- Windows 10 or Windows 11.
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
| vitest | ^5.0.5 | Tests |

## Installation

There is no installer yet. You build and start the app from the source code.

### Recommended route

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

5. Build the app and put a "Bandicroc Projector" shortcut on your desktop:

```powershell
npm run build
```

```powershell
npm run shortcut
```

6. Double-click **Bandicroc Projector** on your desktop to start the app.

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

## Usage

### First run: pick your materials folder

The first time you start the app, it asks for your main class materials folder. Click **Choose folder** to open the folder picker, or drag the folder onto the window. If you drop a single file instead of a folder, the app tells you and waits.

The app remembers the folder. You can change it later with **Change folder** on the Home screen or in **Settings** (gear icon, top right).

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

- **Pen:** draw on the page. Pick one of 5 colours and one of 3 sizes.
- **Scroll and select:** stop drawing so you can scroll, move the image or select PDF text. Your strokes stay visible.
- **Hold Space** while the pen is active to move the page instead of drawing. Let go of Space to draw again.
- Click the **X** on the top toolbar, or the pencil button again, to leave test mode.

Planned: highlighter, text boxes, eraser, undo/redo and saving a copy to "My notes". Right now your strokes are not saved. They are gone when you go back to the file list.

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

Editable shortcuts are planned.

## Where data is stored

- **Settings:** `%APPDATA%\BandicrocProjector\settings.json`. It holds the main folder path, list or grid view, and whether the PDF thumbnails sidebar is shown. If you delete this file, the app starts again with the first-run screen.
- **"My notes" folder (planned):** annotated copies will be saved in a `My notes` folder next to your main folder, not inside it, with the same category structure.
- **Annotation index (planned):** `%APPDATA%\BandicrocProjector\notes-index.json`, listing each original file, its copy and the last edit date.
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
    store.ts                Reads and writes settings.json safely
  shared/                   Types used by both the main process and the UI
    api.ts                  The functions the UI can call
    types.ts                Settings, categories and file entries
  src/                      User interface (React)
    index.html              Page the app window loads
    main.tsx                Starts the React app
    app/                    Screen switching and folder refresh
    screens/                First run, Home, Category and Viewer screens
    viewer/                 Image viewer, PDF viewer, thumbnails, zoom maths
    annotate/               Test mode: toolbar, pen, marks
    components/             Top bar, dialog and icons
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

Licensed under the Apache License 2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
