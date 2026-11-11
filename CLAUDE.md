# CLAUDE.md

At the start of every session, read these three files before doing anything else:
- `SPEC.md`: what the app is, screens, stored data, definition of done
- `VISUALS.md`: the visual system and settings model
- `PLAN.md`: the build steps and their "done when" checks

Don't read `docs/` at the start. Open `docs/zen-scenes.md` only when working on the zen scenes, and `docs/history/` only when the details of a finished step or an older version of a doc are needed.

Rules:
- Work through `PLAN.md` in order. When a step is finished and its "done when" checks pass, tick its box (`- [x]`) in `PLAN.md`. Don't tick a step whose checks you couldn't verify; say what's left for the user to check instead.
- Never build anything listed under "What we don't do" in `SPEC.md`. If a request conflicts with that list, point it out and ask first.
- Original files in the main materials folder are never modified, moved or deleted. Annotated copies go only into the "My notes" folder next to (not inside) the main folder.
- If the plan changes, update `PLAN.md` in the same session. If the spec changes, update `SPEC.md` in the same session, so nothing is lost when the chat is cleared.
- Commit automatically: when a PLAN.md step is finished and its "done when" checks pass, commit it as its own git commit ("Phase X.Y: name"). Other finished changes (docs, rules, fixes) get their own commit too. Only stage the files that belong to that commit.
- Push to `origin` (https://github.com/fifilafufu/bandicroc.projector) only when the user says "push". Then push straight away, without asking again. Never push on your own.
- When a step or fix is done, end the message with what I should see and exactly how to test it, as numbered steps I can follow in the app.
- Questions for the user: always ask with the AskUserQuestion tool (multiple-choice popup), never as a list in text. One clear question per item, 2 options each; the user types their own answer in "Other" when needed.

## Documentation rules
- All project docs (README.md, SPEC.md, PLAN.md, VISUALS.md, CLAUDE.md) are in English only.
- Keep the files read at the start of a session (CLAUDE.md, SPEC.md, VISUALS.md, PLAN.md) as light as possible: they are re-read on every step, so each extra line costs on every step of every session. Say what's true now, not how it got there; no "changed after", "added after" or "decided" notes in them.
- History goes to `docs/history/`, which is only read when needed. When a PLAN.md step is ticked, append its full notes and "done when" checks to `docs/history/plan-steps.md` under its phase, and leave one sentence for that step in PLAN.md, in the same commit.
- Do not update README.md during a phase.
- When I say a phase is finished, update README.md in one pass so it matches the current code and SPEC.md: features, screens, stored data, install steps, requirements and keyboard shortcuts.
- Move features from "Planned features" to "Features" in README.md once they are built and working.
- After that update, tell me which parts of README.md you changed.