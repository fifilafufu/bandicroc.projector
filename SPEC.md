# Bandicroc Projector: Living Spec

Update this file whenever the project changes. Every bigger prompt starts from it.

## 1. What and for whom
A Windows 10 and Windows 11 desktop app that shows any folder of PDFs and images (PNG, JPG) as clear categories, mainly my class materials folder, opens them in a built-in viewer with an annotation test mode, and tracks my daily lessons toward a goal.
The user is me, a student who downloads class materials as one folder with 4 subfolders and wants to find, read and work on them faster than in Windows Explorer and the browser.

## 2. Screens and data

Screens:
- First run: pick the main materials folder (folder picker or drag and drop)
- Home: subfolders as category tiles, stat pills (days left to goal, lessons done)
- Category: list/grid of the files in that subfolder; a file with notes has a second "notes" entry right next to it, which opens it with the notes on top, and an export icon that merges them into a PDF/PNG/JPG
- Viewer: PDF, PNG or JPG with zoom and scrolling; eye button to hide or show notes; test mode toolbar (pen, text box, highlighter, eraser, edit marks, colours, sizes, undo/redo, save)
- Calendar: daily lessons, click to mark done, goal date, days remaining, progress bar
- Settings: interface size, keyboard shortcuts, main folder location
- Appearance: themes and colours as described in VISUALS.md

Stored data:
- Settings: main folder path, theme, UI scale, keyboard shortcuts
- Notes: the marks of each file, kept as a small file in a "My notes" folder that mirrors the category structure, so they stay editable and take almost no space; the original files are never modified
- Exported copies: a file merged with its notes, made on request and saved in "My notes"
- Annotation index: original file path, copy file path, last edited date
- Lessons: id, title, date, done (yes/no), date marked done
- Goal: title, target date

## 3. Definition of done (MVP)
I can open the app and get to any file in my class materials in 2 clicks, without the folder being asked for again after the first run.
I can open any PDF, PNG or JPG inside the app, annotate it in test mode, save the notes, and export it as a copy in "My notes" while the original stays unchanged.
I can add daily lessons, mark them done, and see how many days are left to my goal and how many lessons I've finished.

## 4. What we don't do
- No editing or overwriting original files
- No file types other than PDF, PNG and JPG (.jpg/.jpeg)
- No downloading materials from the school website; I add files to the folder myself
- No cloud sync, accounts or sharing
- No mobile, Mac or Linux version
- No OCR or text recognition on scanned files
- No reminders or notifications