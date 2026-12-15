import type { TourId } from '../../shared/tours'

/** One stop of a tour: the part of the screen marked `data-tour="<target>"`, and what to say about it. */
export interface TourStep {
  target: string
  title: string
  text: string
  /** Only the first of the marked parts on screen, not all of them together. */
  first?: boolean
  /** Left out when this tour was seen already, because it explained the same part. */
  skipAfter?: TourId
  /** The highlighted part stays clickable during this step, with this nudge to try it. */
  tryIt?: string
}

/** What each screen's first-use tour points at. A step whose part isn't on screen is left out. */
export const TOURS: Record<TourId, TourStep[]> = {
  firstRun: [
    { target: 'pick-folder', title: 'Your main folder', text: 'Pick the folder that holds your PDFs and images, or drag it here from Explorer. Each folder inside it becomes a category. Your files are only read, never changed.' },
    { target: 'calendar-button', title: 'Your calendar', text: 'Plan your week in time blocks, tick blocks off as started and done, and count down to your key dates (exams, meetings, homework, birthdays). It works even before you pick a folder.' },
    { target: 'settings', title: 'Settings', text: 'Appearance (themes, colours, interface size), calendar settings, keyboard shortcuts, your main folders, and these tours again.' }
  ],
  home: [
    { target: 'calendar-button', skipAfter: 'firstRun', title: 'Your calendar', text: 'Plan your week in time blocks, tick blocks off as started and done, and count down to your key dates (exams, meetings, homework, birthdays). It works even without a main folder.' },
    { target: 'days-left', title: 'Days left', text: 'Counts down to your nearest key date. Click it to jump to the Calendar.' },
    { target: 'first-tile', title: 'Your categories', text: 'Each subfolder of your main folder is a tile, with how many files it holds. Folders with no files wait folded under Empty. Files you add in Explorer show up here by themselves.' },
    { target: 'main-folder', title: 'Main folders', text: 'Each card is one main folder, headed with its name. Add a folder… at the bottom adds another, in a card of its own. Your original files are only read, never changed.' },
    { target: 'folder-edit', title: 'Edit', text: 'Edit shows where the folder is (behind an eye), a pencil to rename the card, Change… and Remove, and a pencil and an eye on each tile: the pencil sets the name the app shows (the folder on disk keeps its own), the eye turns the name into dots, handy when you share your screen.' },
    { target: 'answer-sheets', title: 'Answer sheets', text: 'Word files you type your homework answers in: paste the question, write the answer, one numbered question per part. They are kept in Answer sheets in the Bandicroc Projector folder, and Word opens them too.' },
    { target: 'settings', skipAfter: 'firstRun', title: 'Settings', text: 'Appearance (themes, colours, interface size), calendar settings, keyboard shortcuts, your main folders, and these tours again.' }
  ],
  category: [
    { target: 'file-view', title: 'List or grid', text: 'Show the files as a list with dates and sizes, or as a grid of previews.', tryIt: 'Switch between them and see which you like.' },
    { target: 'first-folder', title: 'Folders inside', text: 'Each folder inside shows as a tile with how many files it holds. Click one to go in; the path above, Back or Esc take you up again.' },
    { target: 'first-file', title: 'Open a file', text: 'Click any PDF, PNG, JPG or Word file to open it in the viewer.' },
    { target: 'notes-entry', title: 'Your notes', text: 'A file you have written on gets a “notes” entry beside it. Open it to go on editing your marks.' },
    { target: 'export', title: 'Export', text: 'Merges your notes into a copy (PDF, PNG or JPG) in “Import-export notes”, in the Bandicroc Projector folder. The original stays as it was.' },
    { target: 'back', title: 'Back', text: 'Back, or Esc, takes you to the screen before.' }
  ],
  viewer: [
    { target: 'file-tabs', first: true, title: 'Tabs', text: 'Every file you open gets a tab along the top, as in a browser, and keeps its place and unsaved work. Ctrl+Tab goes to the next tab, a + opens another file, and a tab dragged down off the row becomes a window of its own, pinned on top.' },
    { target: 'test-mode', title: 'Notes mode', text: 'Write on the file: pen, highlighter, text boxes and an eraser. Your marks are saved as notes, never into the file itself.' },
    { target: 'notes-eye', title: 'Hide your notes', text: 'Hides your marks to see the clean page, and shows them again.' },
    { target: 'thumbnails', title: 'Pages', text: 'Shows or hides the page thumbnails. Click one to jump to that page.' },
    { target: 'zoom', title: 'Zoom', text: 'Zoom out and in, fit the page to the window, or show it at 100%. Ctrl and the mouse wheel zoom where the mouse is.', tryIt: 'Give the buttons a try.' },
    { target: 'page-number', title: 'Go to a page', text: 'Type a page number and press Enter. Ctrl+F finds words in a PDF. At the end of a file, Done ticks its block on the calendar and marks the file done, with Undo.' },
    { target: 'one-page', title: '1 page', text: 'Shows one whole page at a time: the wheel and the arrow keys go a page. Press it again, or P, for the long scroll.', tryIt: 'Give it a try.' },
    { target: 'rotate', title: 'Turn the image', text: 'Turns the picture a quarter to the right. The file stays as it is, and the turn is remembered.' },
    { target: 'fill-in', title: 'Fill in', text: 'On a Word worksheet: type your answers, highlight and colour text. They are saved in your own copy in “My notes”, and the original stays as it was.' },
    { target: 'viewer-toolbar', title: 'This toolbar', text: 'It fades when the mouse stands still. Move the mouse to bring it back.' }
  ],
  testMode: [
    { target: 'test-tools', title: 'Tools', text: 'Scroll and select, Pen, Highlighter (it snaps to PDF text), Text box, Eraser and Edit marks. Hold Space to move the page while you draw.' },
    { target: 'test-style', title: 'Colour and size', text: 'Pick a colour and one of three sizes. With Edit marks, a colour recolours the selected mark.' },
    { target: 'test-history', title: 'Undo and redo', text: 'Up to 200 steps. Ctrl+Z and Ctrl+Y work too.' },
    { target: 'test-save', title: 'Save', text: 'Saves your marks as notes in “My notes”, in the Bandicroc Projector folder (Settings → App folder). Leaving with unsaved marks asks first.' },
    { target: 'test-leave', title: 'Back to reading', text: 'Leaves notes mode. Your marks stay on the page.' }
  ],
  calendar: [
    { target: 'week-nav', title: 'Weeks', text: 'Step through the weeks. The now line and the dimmed past show where you are today.' },
    { target: 'goal-pills', title: 'Key date countdowns', text: 'Days left to your nearest and your high-priority key dates. Click one to see them all.' },
    { target: 'block', first: true, title: 'Blocks', text: 'Click a block for its details and topic. A block with a tick circle can be ticked off: click the circle once for started, again for done.' },
    { target: 'zen-button', title: 'Zen', text: 'One quiet day beside a pixel-art scene that follows the real time of day, with a clock, what’s next and a breathing circle.' },
    { target: 'calendar-views', title: 'Month and Year', text: 'Month shows the weeks as rows of days with their blocks and key dates; Year shows the whole year as rows of months, each block a coloured dash. Click a day in either to open its week.' },
    { target: 'calendar-show', title: 'Hide days off and Time', text: 'Hide days off leaves the days off out of the week. Time shows how long each block took, planned and actual, by day, week or month.' },
    { target: 'week-nav', title: 'Keys', text: 'Shift on its own hides the buttons, then more, step by step; T hides the top bar; Z switches between Week and Zen. Right-click the week’s head to pick what the second Shift hides.' },
    { target: 'edit-calendar', title: 'Edit calendar', text: 'The calendar opens read-only, so nothing moves by accident. Everything that changes it is in here.' }
  ],
  calendarEdit: [
    { target: 'presets', title: 'Presets', text: 'Click a preset, then click empty time to place it, or drag it onto the week. Double-click one to edit it. Starter sets, Import and Export are on this line.' },
    { target: 'preset-select', title: 'Change several at once', text: 'Select, then click presets: Change… gives them all the same length, colour or tick circle, and Delete… removes them together.' },
    { target: 'week-grid', title: 'Add and move blocks', text: 'Click empty time to add a block, drag across empty time to select several, or Ctrl+click blocks to pick them one by one, even on different days. Drag a block to move it. Two blocks at the same time sit side by side: drag one sideways to swap their places.' },
    { target: 'move-mode', title: 'What a drag changes', text: 'Right-click switches between only this block, this weekday from now on, and all days from now on.' },
    { target: 'calendar-tools', title: 'No need to plan your sleep', text: 'Set the hours to show so your day starts when you get up and ends when you go to bed. It looks cleaner than Sleep blocks, and with the calendar open all day you can see when your day ends.' },
    { target: 'calendar-tools', title: 'Shape your calendar', text: 'A start date, the hours to show, colours, days off, and key dates with their countdowns. Clear empties the calendar (presets stay).' },
    { target: 'plan-file', title: 'Plan file', text: 'Saves the whole calendar as one file, to carry to another PC and open there.' },
    { target: 'edit-calendar', title: 'Done editing', text: 'Back to the read-only calendar.' }
  ],
  appearance: [
    { target: 'theme-grid', title: 'Themes', text: 'Pick a look for the whole app. Koi, Forest and Mountains match the zen scenes, and Aero is glass and gloss. Themes you make yourself show here too, with × to delete them.', tryIt: 'Click a few and see which one you like. Each shows straight away.' },
    { target: 'theme-mode', title: 'Mode', text: 'Dark, Light, or System to follow Windows. Classic picks its dark or light version; light themes like Sage or Koi show their night version on Dark. Dark themes like Midnight stay dark.' },
    { target: 'theme-follow', title: 'Follows', text: 'Light themes like Sage, Koi or Preppy pink can dim in the evening and turn dark around sunset. Classic (it has Mode), dark themes like Midnight, and any theme while Mode is Dark can’t, so the switch is off for them. With the zen switch on, the zen view wears the theme of its scene; with the document switch on, an open PDF, image or Word file gives the app its colours.', tryIt: 'Tick a switch to try it. You can untick it again.' },
    { target: 'theme-look', title: 'Block text and Aero', text: 'Block text in the panel colour turns the calendar’s block text light or dark with the theme. Aero glass and gloss gives any theme the glass panels and glossy buttons of Aero, and Aero zen scenes swaps the pixel scenes for smooth glossy ones.', tryIt: 'Tick Aero glass to see it, and untick it again.' },
    { target: 'theme-colours', title: 'Colours', text: 'Background, panels, text and accent. Every other colour is worked out from these four. The accent can also come from the Calendar’s palette.' },
    { target: 'theme-shape', title: 'Text and shape', text: 'Fonts for text and headings, how round the corners are, and whether the toolbars over documents are dark or light.' },
    { target: 'theme-adjusted', title: 'Kept readable', text: 'When a colour would make text hard to read, it is nudged until it’s clear again, and listed here.' },
    { target: 'theme-save', title: 'Save or undo', text: 'Changes show live. Save keeps them in this theme, Save as new theme makes your own copy, and the two Resets undo unsaved changes or go back to the original.' },
    { target: 'theme-files', title: 'Share a theme', text: 'Export saves the theme as a file. Import adds a theme from a file as one of your own.' }
  ],
  starter: [
    { target: 'starter-grid', title: 'Tick what you need', text: 'Ticked presets are added. Each shows its length: classes are 1 hour; lectures, seminars, labs, studios and workshops 90.' },
    { target: 'starter-grid', title: 'Change them first', text: 'None of these is fixed. Double-click a chip to change its name, emoji, length, colour or whether it has a tick circle before you add it.' },
    { target: 'starter-select', title: 'Several at once', text: 'Select, then click chips (or Select ticked), and Change… gives them all the same length, colour or tick circle.' },
    { target: 'starter-apply', title: 'Edit them any time', text: 'Once added they sit in Presets under Edit calendar: double-click one to edit it, use Select to change several, × to delete, and Starter sets to come back here.' }
  ],
  blockEdit: [
    { target: 'block-class', title: 'This block only', text: 'Opened from a block on the calendar, the top part is about that one day’s block: cancel it or move it. Under Details you can give it a topic such as “Mini test”: Repeat for puts the same topic on that many blocks after it, and Number them counts them: Mini test 1, 2, 3. Opened again, it shows how many still have it.' },
    { target: 'block-class-files', title: 'Files of this block', text: 'The files from the pinned folder that go with this block. × takes one off (it won’t come back by itself), and Add from the folder… puts another one on. The other blocks stay as they are.' },
    { target: 'block-link', title: 'A link for this block', text: 'Paste a meeting link (Zoom, Teams, Meet…) and the words its button shows. Repeat for copies it to the next few blocks (separately from the topic); Every block from now on puts it on all later ones. It opens only when you click its button in the block’s details.' },
    { target: 'block-name', title: 'Name and emoji', text: 'What the block is called. Changing the name, emoji or colour here changes every block of that name, and its preset if it has one.' },
    { target: 'block-repeat', title: 'When it repeats', text: 'Every day in one click, weekly on chosen days, every few working days, every few weeks, one time, or Custom: pick any dates in a month calendar, all at the same time. Starts and Ends limit it to a period, or it can end at one of your key dates.' },
    { target: 'block-time', title: 'Time', text: 'From and To, or How long: pick one or type your own, such as 40 or 2h 40m. Times a day sets up several of the same block in one go, like five meals, each with its own time and length.' },
    { target: 'block-details', title: 'Details', text: 'A note such as the room or the teacher, shown when you click the block, and its topic.', tryIt: 'Type a note to try it.' },
    { target: 'block-folder', title: 'Pinned folder', text: 'Pin a folder from your materials and its files go on the next blocks, so a block opens its files with one click. Starts on and Files per block are right under it; Files… lets you leave files out, drag them into your own order and put several on one block.' },
    { target: 'block-options', title: 'Options', text: 'Has a tick circle lets you tick the block off: once for started, again for done. Shows as a break puts a short block (a meal) as a band inside a longer one, and Just a guide only labels what goes on then. Same note, topic, link and folder for every block of this name shares them with all blocks of that name. You can also save the block as a preset here.' },
    { target: 'block-save', title: 'Save', text: 'Nothing changes until you press Save. Delete removes the block from every day it repeats on.' }
  ],
  zen: [
    { target: 'week-button', title: 'Week', text: 'Back to the whole week. The Calendar opens in the view you left it in.' },
    { target: 'zen-zoom', title: 'Zen 1 and Zen 2', text: 'Zen 1 shows the whole day, Zen 2 the four hours around now.', tryIt: 'Switch between them.' },
    { target: 'zen-scene', title: 'Scenes', text: 'Forest, Mountains or Koi, coloured by the real sun where you live (latitude is in Settings). The mirror button flips the scene.', tryIt: 'Try each scene and pick your favourite.' },
    { target: 'breathe', title: 'Breathe', text: 'Box breathing: follow the circle. The button beside it sets the seconds of each side.' },
    { target: 'zen-panel', title: 'Your day', text: 'Blocks open here and their circles work too. Changes are made in the Week view.' }
  ]
}
