<!-- Full SPEC.md as it was on 2026-11-11, before it was slimmed. History only: SPEC.md is the current spec. -->

# Bandicroc Projector: Living Spec

Update this file whenever the project changes. Every bigger prompt starts from it.

## 1. What and for whom
A Windows 10 and Windows 11 desktop app that shows any folder of PDFs and images (PNG, JPG) as clear categories, mainly my class materials folder, opens them in a built-in viewer with an annotation test mode, and lets me plan my week and mark my classes toward my goals.
The user is me, a student who downloads class materials as one folder with 4 subfolders and wants to find, read and work on them faster than in Windows Explorer and the browser.

## 2. Screens and data

Screens:
- First run: pick the main materials folder (folder picker or drag and drop). The big Calendar button and the stat pill are here too, so the Calendar works without a main folder, also when the folder can't be found
- Home: subfolders as category tiles, a big Calendar button above them, a stat pill (days left to the nearest goal, which opens the Calendar)
- Category: list/grid of the files in that subfolder; a file with notes has a second "notes" entry right next to it, which opens it with the notes on top, and an export icon that merges them into a PDF/PNG/JPG
- Viewer: PDF, PNG or JPG with zoom and scrolling; eye button to hide or show notes; test mode toolbar (pen, text box, highlighter, eraser, edit marks, colours, sizes, undo/redo, save)
- Calendar: opens to look at. Clicking a block shows its topic and when it is, clicking a goal shows all goals with their days left, and the circles work. Everything that changes the calendar (presets, time range, Clear, Colours, Days off, Plan file, editing goals, adding, dragging and editing blocks) only shows after clicking Edit calendar, until Done editing. Top to bottom:
  - Weekly calendar: a week with a time range I choose, from a start date I can set in Edit calendar: before it the calendar is a quiet blank area, nothing shows, nothing can be placed and nothing sends a notification. Nothing is deleted and time blocks with a name, emoji and colour. Blocks repeat on a schedule (weekdays, every few days or every few weeks, for a set period; one gap of an "every few weeks" block can be longer, and the classes after it follow) unless marked as a one-time occasion, and presets make adding them quick; a plus button makes a new preset with any name, emoji and colour, and double-clicking a preset edits it. Colours are only set on a preset or in the Colours panel, never on a single block: blocks take the colour of the preset with their name, and its name and emoji can only be changed on the preset, which changes every block of that name. The week takes the whole window and its hours share the height, so the whole time range shows at once; only a long range in a low window scrolls inside the grid. Clicking empty time makes a block; dragging selects several, and dragging one of the selected blocks moves them all. While editing, a right-click switches what dragging or resizing a class of a repeating block changes, and the bottom of the calendar says which one is on: only this class, this weekday from now on, or all days from now on, where classes that already happened stay. Classes keep their topics and marks. A Clear button empties the whole calendar after asking, and keeps the presets. A colour is a tag such as mid purple, and the palette chosen in the Colours panel decides what every tag looks like. It also sets the accent colour of the whole app: neutral with a palette of all colours, complementary with a palette of one family. A line across the week shows the time right now, and what has passed is dimmed. Each class of a block can have its own topic, such as "History: Mini test 1". Classes of a block that counts as a lesson have a circle on the block, and clicking it marks them not started, started or done; empty time is free time
  - Plan file: a button at the bottom of Edit calendar exports the whole calendar as one file and imports such a file on another PC, which replaces everything on the calendar there after asking. It carries blocks, presets, classes, goals, palette, time range, start date and days off; the main folder, notifications and notes on files stay out of it
  - Goals: a Goals button in Edit calendar adds, changes and deletes them; above the week, a pill shows the days left to the nearest goal and to each high-priority goal, and passed goals stop counting. A goal can have a start and end time: it then shows on the calendar on its date, dashed like a one-time occasion, in an alert colour. A block's schedule can end at a goal, and moves with it: on the goal's day, only a class that's over when the goal starts still happens
- Zen view: a Zen button on the Calendar shows the calendar next to a quiet scene, only to look at, and the Calendar keeps opening that way until the Week button goes back.
  - Zen 1 shows the whole day, and arrows go to other days. Zen 2 zooms in on four hours: two before now and two after, with the now line staying in the middle while the day moves past it, also past midnight
  - Four scenes in pixel art, all following the real time of day, with the colours changing slowly minute by minute through night, dawn, day, golden hour, sunset and blue hour. Forest: a lake with hills and pines, moving clouds and water, stars at night. Trees sway gently in the wind, and the Street's ivy flutters. Mountains: layered ridges fading into a golden haze under a pale teal sky, long bands of cloud and dark spruces in front, in the warm colours of an evening in the hills. Street: a cobbled lane between brick buildings, red ivy on one, warm sun on the other, a street lamp and a few windows that light up at night. Street takes its colours from warm brick in low sun under a deep blue sky, and its bricks, windows and cobbles are drawn in true perspective. Koi: a pond seen from above, with water lilies and koi that swim slowly under them; from 22:00 they go to sleep together and lie still, and at 06:00 they wake up and swim off
  - Beside it: the clock, what's on now or next, a calm line that changes each day, and a breathing circle to follow. It starts as box breathing, 4 seconds in, hold, out and hold, and each side can be set from 1 to 20 seconds; a hold can also be 0, which leaves it out
  - Clicking a block shows its topic and when it is, the circles work, and everything else that changes the calendar stays in the week view
  - When running from the project (never in the installed app), a Test time slider sets the time of the whole zen view. It isn't saved and changes nothing on the calendar
- Settings: interface size, a button to Appearance, keyboard shortcuts, main folder location, notifications on or off
- Appearance: Mode (System, Light, Dark) for Classic, a grid of theme cards (Classic, Preppy pink, Midnight, Sage and my own), and fields for background, panels, text, accent, body and heading font, corner roundness and overlay style, shown live, with Save, Save as new theme, Reset to my saved theme and Reset to default. A theme's accent can follow the calendar palette (on for Classic). Colours that would be hard to read are adjusted and listed. The theme is there from the first moment the window shows. Details in VISUALS.md

Stored data:
- Settings: main folder path, mode, chosen theme, UI scale, keyboard shortcuts, calendar view (week or zen), zen scene, zen zoom, breathing seconds, calendar time range, calendar start date, days off, block palette, notifications on or off
- Themes: my own themes and my edits of the built-in ones (colours, fonts, corner roundness, overlay style, whether the accent follows the calendar palette)
- Notes: the marks of each file, kept as a small file in a "My notes" folder that mirrors the category structure, so they stay editable and take almost no space; the original files are never modified
- Exported copies: a file merged with its notes, made on request and saved in "My notes"
- Annotation index: original file path, copy file path, last edited date
- Time blocks: name, emoji, colour, start and end time, schedule, whether it counts as a lesson, date if it's a one-time occasion; plus saved presets
- Classes: what's set on one class of a block: topic, date started, date done, cancelled, moved to another date and time
- Goals: title, date, high priority (yes/no), start and end time (optional)

## 3. Definition of done (MVP)
I can open the app and get to any file in my class materials in 2 clicks, without the folder being asked for again after the first run.
I can open any PDF, PNG or JPG inside the app, annotate it in test mode, save the notes, and export it as a copy in "My notes" while the original stays unchanged.
I can plan my week in time blocks, mark classes started and done on the calendar, and see how many days are left to my nearest and most important goals.

## 4. What we don't do
- No editing or overwriting original files
- No file types other than PDF, PNG and JPG (.jpg/.jpeg)
- No downloading materials from the school website; I add files to the folder myself
- No cloud sync, accounts or sharing; a plan file I carry to my other PC myself is fine
- No mobile, Mac or Linux version
- No OCR or text recognition on scanned files
- No notifications while the app is closed; nothing runs in the background
- No lessons list and no progress line saying how far behind I am: classes are marked on the calendar blocks