# Bandicroc Projector: Living Spec

Update this file whenever the project changes. Every bigger prompt starts from it.

## 1. What and for whom
A Windows 10 and Windows 11 desktop app that shows any folder of PDFs and images (PNG, JPG) as clear categories, mainly my class materials folder, opens them in a built-in viewer with an annotation test mode, and tracks my daily lessons toward a goal.
The user is me, a student who downloads class materials as one folder with 4 subfolders and wants to find, read and work on them faster than in Windows Explorer and the browser.

## 2. Screens and data

Screens:
- First run: pick the main materials folder (folder picker or drag and drop)
- Home: subfolders as category tiles, a big Calendar button under them, stat pills (days left to goal, lessons done)
- Category: list/grid of the files in that subfolder; a file with notes has a second "notes" entry right next to it, which opens it with the notes on top, and an export icon that merges them into a PDF/PNG/JPG
- Viewer: PDF, PNG or JPG with zoom and scrolling; eye button to hide or show notes; test mode toolbar (pen, text box, highlighter, eraser, edit marks, colours, sizes, undo/redo, save)
- Calendar, top to bottom:
  - Weekly calendar: a week with a time range I choose, and time blocks with a name, emoji and colour. Blocks repeat on a schedule (weekdays or every few days, for a set period) unless marked as a one-time occasion, and presets make adding them quick; a plus button makes a new preset with any name, emoji and colour, and double-clicking a preset edits it. Colours are only set on a preset or in the Colours panel, never on a single block: blocks take the colour of the preset with their name, and its name and emoji can only be changed on the preset, which changes every block of that name. The week takes the whole window and its hours share the height, so the whole time range shows at once; only a long range in a low window scrolls inside the grid. Clicking empty time makes a block; dragging selects several, and dragging one of the selected blocks moves them all. A Clear button empties the whole calendar after asking, and keeps the presets and lessons. A colour is a tag such as mid purple, and the palette chosen in the Colours panel decides what every tag looks like. A line across the week shows the time right now, and what has passed is dimmed. Each class of a block can have its own topic, such as "History: Mini test 1"; empty time is free time
  - Progress: how far ahead or behind I am, lessons done and open, days left to the nearest goal and to each high-priority goal
  - Lesson plan: classes of blocks that count as lessons, files from pinned folders (linked to a block, or dated by a pace such as one file every 2 days) and lessons added by hand, each with a circle for started and done
- Settings: interface size, keyboard shortcuts, main folder location, notifications on or off
- Appearance: themes and colours as described in VISUALS.md

Stored data:
- Settings: main folder path, theme, UI scale, keyboard shortcuts, calendar time range, days off, block palette, notifications on or off
- Notes: the marks of each file, kept as a small file in a "My notes" folder that mirrors the category structure, so they stay editable and take almost no space; the original files are never modified
- Exported copies: a file merged with its notes, made on request and saved in "My notes"
- Annotation index: original file path, copy file path, last edited date
- Lessons: id, title, date, date started, done (yes/no), date marked done, linked file (optional)
- Pinned folders: folder path, linked block, or start date and pace
- Time blocks: name, emoji, colour, start and end time, schedule, whether it counts as a lesson, date if it's a one-time occasion; plus saved presets
- Classes: what's set on one class of a block: topic, linked file, date started, date done, cancelled, moved to another date and time
- Goals: title, date, high priority (yes/no)

## 3. Definition of done (MVP)
I can open the app and get to any file in my class materials in 2 clicks, without the folder being asked for again after the first run.
I can open any PDF, PNG or JPG inside the app, annotate it in test mode, save the notes, and export it as a copy in "My notes" while the original stays unchanged.
I can plan my week in time blocks, pin a folder or add lessons by hand, mark them started and done, and see how far behind I am, how many days are left to my nearest and most important goals, and how many lessons I've finished.

## 4. What we don't do
- No editing or overwriting original files
- No file types other than PDF, PNG and JPG (.jpg/.jpeg)
- No downloading materials from the school website; I add files to the folder myself
- No cloud sync, accounts or sharing
- No mobile, Mac or Linux version
- No OCR or text recognition on scanned files
- No notifications while the app is closed; nothing runs in the background