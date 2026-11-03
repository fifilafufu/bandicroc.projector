# CLAUDE.md

At the start of every session, read these three files before doing anything else:
- `SPEC.md`: what the app is, screens, stored data, definition of done
- `VISUALS.md`: the visual system and settings model
- `PLAN.md`: the build steps and their "done when" checks

Rules:
- Work through `PLAN.md` in order. When a step is finished and its "done when" checks pass, tick its box (`- [x]`) in `PLAN.md`. Don't tick a step whose checks you couldn't verify; say what's left for the user to check instead.
- Never build anything listed under "What we don't do" in `SPEC.md`. If a request conflicts with that list, point it out and ask first.
- Original files in the main materials folder are never modified, moved or deleted. Annotated copies go only into the "My notes" folder next to (not inside) the main folder.
- If the plan changes, update `PLAN.md` in the same session. If the spec changes, update `SPEC.md` in the same session, so nothing is lost when the chat is cleared.
- Never commit or push on your own. Leave changes uncommitted until the user has tested them and explicitly says to commit; the user may scrap uncommitted work back to the last commit. When told to commit, each finished PLAN.md step is its own git commit, pushed to `origin` (https://github.com/fifilafufu/bandicroc.projector).
- Questions for the user: always ask with the AskUserQuestion tool (multiple-choice popup), never as a list in text. One clear question per item, 2 options each; the user types their own answer in "Other" when needed.

## Documentation rules
- Do not update README.md during a phase.
- When I say a phase is finished, update README.md in one pass so it matches the current code and SPEC.md: features, screens, stored data, install steps, requirements and keyboard shortcuts.
- Move features from "Planned features" to "Features" in README.md once they are built and working.
- After that update, tell me which parts of README.md you changed.