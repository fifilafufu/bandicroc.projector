# In progress

Full notes and "done when" checks of PLAN.md steps that are being built or are built but not yet checked. Read the step you are working on. When a step is ticked in PLAN.md, move its entry from here to `docs/history/plan-steps.md` in the same commit.

## Homework: answer sheets and snips
The daily routine this replaces: copy a question from the school site, answer it in Word, screenshot it, save the screenshot by hand (Windows 10 doesn't save snips) and upload it, about 10 times a day. The school page takes a file only; pasting a picture doesn't work there. Nothing here runs once the app is closed; snips are PNG and answer sheets .docx, so no new file types. Electron's own `globalShortcut`, `desktopCapturer`, `screen`, `clipboard` and `webContents.startDrag`; no new dependencies.

- [ ] **H.1 Snip anywhere**
  A snip shortcut (default Ctrl+Alt+S, editable under Keyboard shortcuts; check it's free in `shared/shortcuts.ts`) works over any program while the app is open, also minimised (`globalShortcut`, freed on quit). It lays a dimmed, frameless, always-on-top window over every screen with a still of that screen; dragging a box cuts that part out, Esc or a right-click cancels. The cut is saved at once as a PNG, full resolution (screen scale factor kept), in the Screenshots folder (default `<app folder>\Screenshots`, made on first snip). Name: "<file>.MM.DD.YY.png", where <file> is the name without extension of the file in the app's front tab (the answer sheet or a PDF), or "Screenshot" when no file is open; a second snip that day gets " (2)", then " (3)". The clipboard gets the picture and the full path as text at once, so in a website's upload window Ctrl+V in the File name box and Enter picks the snip.
  *Done when:* with the app minimised and the browser in front, the shortcut dims the screen, a dragged box is in Screenshots straight away with the right name and crisp at 125% scaling; a second snip that day is "(2)"; Ctrl+V in Paint pastes the picture and Ctrl+V in a browser's upload File name box picks the file; Esc leaves no file; after closing the app the shortcut does nothing; tests and typecheck pass.

- [ ] **H.2 Snip pop-up and Screenshots folder**
  After a snip, a small pop-up in the screen's bottom right (theme tokens, card and button primitives) shows the snip; dragging it onto a page's upload area drops the file (`startDrag`). It has Rename (the name, .png kept), Open folder (Explorer with the file selected) and ×; it fades after 8 s unless the mouse is on it. Settings → App folder gets a Screenshots row: the path, Open, Change… (folder picker; never inside or around a main folder), Default. New setting `screenshotFolder` (null for the default), in All settings under Folders.
  *Done when:* the pop-up shows each snip, a drag onto a test upload page uploads it, Rename changes the file, Open folder selects it in Explorer; a folder changed in Settings gets the next snip and survives a restart; a main folder is refused; it looks right on a dark, a light and a day theme.

- [ ] **H.3 Answer sheets**
  An answer sheet is a .docx the app makes in `<app folder>\Answer sheets` ("Answers.docx", then "Answers 2.docx"; renamable, e.g. after the subject), listed on Home as its own card with New answer sheet; it opens in a tab like any file and Word can open it too. In the app it's typed in like a page: + Question adds the next numbered part ("Question N" heading, a box for the pasted question, the answer under it); Ctrl+V of text keeps the words (bold, italic, lists), of a picture puts it in. Saved on Ctrl+S and when the tab closes. The app keeps its own formatting only: heavy Word formatting made in Word may come back simplified. Can be a key date's file, so homework opens on it.
  *Done when:* a new sheet with 3 questions, text pasted from a website and a pasted picture, saved, reopens the same and opens in Word with the numbered parts; it never lands in a main folder; tests and typecheck pass.

- [ ] **H.4 An answer as a picture**
  Each question part of an answer sheet has a camera button: one click saves just that question and its answer as a picture (white page, the sheet's width, crisp at 2×), named and copied like a snip and with the same pop-up. No dragging needed.
  *Done when:* the camera on question 2 of "Answers" saves "Answers.11.30.26.png" holding only question 2, sharp when zoomed; the picture and path are on the clipboard.

- [ ] **H.5 Sign my work**
  One switch "Write my name on my work" (Settings → My name, and a toggle in the snip pop-up for the next ones). On: my name is the first line of filled-in Word copies and answer sheets (`setOwnerLine`), a small line on top of exported PDFs (pdf-lib) and on answer pictures. Off: no name written anywhere; Word copies are still named "<my name> <file>.docx" in My notes. New setting `signWork` (default on, as now), in All settings under Other.
  *Done when:* off, a saved worksheet, an exported PDF and an answer picture carry no name; on, each has it once, also after saving again; the switch survives a restart.
