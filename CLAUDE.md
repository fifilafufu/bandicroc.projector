# CLAUDE.md

At the start of every session, read these three files before doing anything else:
- `SPEC.md`: what the app is, screens in short, stored data, definition of done, what we don't do
- `VISUALS.md`: the shared visual system, cohesion rules and theme model
- `PLAN.md`: the build steps, one line each, and which are open

## Docs map (open only when the task needs it)
- `docs/spec-screens.md`: full behaviour of each screen. Open the section for the screen being changed
- `docs/visuals-screens.md`: exact look of each screen (Calendar, Zen, Viewer, Settings, tours, time of day). Open the section for the screen being changed
- `docs/zen-scenes.md`: pixel-art scene details, only when working on the zen scenes
- `docs/architecture.md`: tech stack, code layout, data file formats. Open when adding a module, data field or dependency
- `ARCHITECTURE.md` (+ `docs/architecture.html`, Polish copy `docs/architecture.pl.html`): big picture, bottlenecks and the proposed Architecture 2.0. Open when planning structural changes
- `docs/in-progress.md`: full notes and "done when" checks of open PLAN.md steps. Open the step being worked on or checked
- `docs/history/`: finished steps and older versions of docs. Only when the details of a finished step are needed

## Rules
- Work through `PLAN.md` in order. When a step is finished and its "done when" checks pass, tick its box (`- [x]`). Don't tick a step whose checks you couldn't verify; say what's left for the user to check instead.
- Never build anything listed under "What we don't do" in `SPEC.md`. If a request conflicts with that list, point it out and ask first.
- Original files in the main materials folders are never modified, moved or deleted. Notes and annotated copies go only into the app folder ("Bandicroc Projector", where the user chose it), which is never inside or around a main folder.
- Commit automatically: when a PLAN.md step is finished and its "done when" checks pass, commit it as its own git commit ("Phase X.Y: name"). Other finished changes (docs, rules, fixes) get their own commit too. Only stage the files that belong to that commit.
- Push to `origin` (https://github.com/fifilafufu/bandicroc.projector) only when the user says "push". Then push straight away, without asking again. Never push on your own.
- When a step or fix is done, end the message with what I should see and exactly how to test it, as numbered steps I can follow in the app.
- Questions for the user: always ask with the AskUserQuestion tool (multiple-choice popup), never as a list in text. One clear question per item, 2 options each; the user types their own answer in "Other" when needed.

## Keeping docs up to date
Docs must always match the code, so nothing is lost when the chat is cleared. Update them in the same commit as the change:
- A change in behaviour: update its section in `docs/spec-screens.md`, and its line in `SPEC.md` if the short version changes.
- A change in look: update `docs/visuals-screens.md`; a change to tokens, primitives or cohesion rules: update `VISUALS.md`.
- A new data field, file, folder or dependency: update `docs/architecture.md` (and SPEC.md's Stored data if it is user data).
- A plan change: update `PLAN.md` and `docs/in-progress.md`. A spec change: update `SPEC.md`.
- New UI follows the cohesion rules in `VISUALS.md`: theme tokens only, existing primitives, every theme setting reaches it.

## Keeping the start files slim
`CLAUDE.md`, `SPEC.md`, `VISUALS.md` and `PLAN.md` are read in every session, so every line costs tokens every time. Keep them as light as possible:
- Say what's true now, not how it got there: no "changed after", "added after", "decided" or "moved from" notes.
- Details go to `docs/`; the start files keep only what is needed on almost every task, and point to where the rest is.
- PLAN.md: a finished step keeps one sentence (related finished steps may share one line); an open step keeps one line, with its full notes in `docs/in-progress.md`. When a step is ticked, move its entry from `docs/in-progress.md` to `docs/history/plan-steps.md` under its phase, in the same commit. A fixed item under "To do / known issues" moves to history too.
- Rough budget: PLAN.md under 8 KB, SPEC.md and VISUALS.md under 7 KB each. When one grows past it, move details into `docs/` and tell me.
- All project docs (README.md, SPEC.md, PLAN.md, VISUALS.md, CLAUDE.md and `docs/`) are in English only, except `docs/architecture.pl.html` (keep it in step with `docs/architecture.html`).

## README.md
- Do not update README.md during a phase.
- When I say a phase is finished, update README.md in one pass so it matches the current code and SPEC.md: features, screens, stored data, install steps, requirements and keyboard shortcuts.
- Move features from "Planned features" to "Features" in README.md once they are built and working.
- After that update, tell me which parts of README.md you changed.
