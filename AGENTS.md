# benogle.com

Ben's personal site: built with Eleventy and served by Cloudflare Workers static assets, deployed from `master`. How to run it locally and deploy it is in [README.md](README.md).

- Before opening a PR, run `node .livingspec/check.mts` (Node 22.18 or newer).
- Repo docs (`docs/`, `README.md`, `AGENTS.md`, `CLAUDE.md`) are excluded from the built site by the ignore list in `eleventy.config.js`. Keep a new root-level doc out of the site the same way.

<!-- living-spec:start -->

## Living Spec

This repo keeps its docs true with Living Spec 0.4.0. The full method is in `.livingspec/RULES.md`. This block is managed: change `docs/livingspec.md` instead of editing it.

Before you work:

1. Read `docs/README.md` (the map: it links the product page, where project docs live), the spec areas in `docs/spec/` for what you will touch, and the `README.md` beside each module you will touch. Read only those.
2. Read `docs/livingspec.md`. Its overrides win over this block.

On every change:

3. `docs/spec/` says what the default branch does now. If your PR changes behavior a user would notice, edit the spec in the same PR. If it doesn't, put `Spec impact: none — <reason>` in the PR body.
4. Keep plans, history, dates and file names out of the spec. Put a blank line between statements.
5. If the code and the spec disagree and your task isn't to change that behavior, stop and raise it. Never edit the spec to match the code on your own.
6. If you change how a module works, fix its `README.md` in the same PR. For these notes the code wins.
7. When a human chooses between options, or you make a technical choice someone could undo by accident, add a decision as its own file, `docs/decisions/YYYY-MM-DD-title.md`, from `.livingspec/templates/decision.md`. It names an alternative it rejected: a choice with none is a fact for the spec. Never edit an old decision or add to a yearly log yourself. Supersede the decision, and leave the logs alone: after your PR merges, a workflow moves your file into the log and numbers it. In code, and in a doc outside a link, cite a decision by its title, never by a number or a path. In a doc, a link to a decision may show its number.
8. Don't create docs anywhere else. Every fact has one home, and everything else links to it.
9. Never write status by hand. It is computed from pull requests.
10. Before opening a PR, run `node .livingspec/check.mts`, then get a fresh-eyes review with `.livingspec/review.md`.
11. A PR that belongs to a project carries `Project:` and `Task:` lines in its body. `Task:` lists every task the PR covers. Before building a task, read its project doc and move any answered open questions to Decisions (`spec-shape`).
12. Before a change that isn't part of a project, look at the Roadmap and Ideas on the product page. A PR that finishes a Roadmap line carries `Roadmap:` and enough of the line's first words to tell it from the others. An idea you were asked to build moves to the Roadmap first.

Around the work:

13. Work that needs more than one PR, or a decision from a human, starts with the `spec-shape` skill and an approved project doc. Don't build before the approval.
14. After any PR merges, run `spec-land`. It updates status, takes finished lines off the Roadmap, archives addressed feedback and closes finished projects.
15. When a human gives feedback about the docs or this process, run `spec-tune`. Feedback about Living Spec itself that you can't fix in its source repo becomes an issue there, so it isn't lost in a chat. Feedback about the product itself is handled under 16.
16. When a human decides on work for later, add a line to the Roadmap on the product page. When a human floats an idea without asking for it to be built, add it under Ideas instead: one line, ending with today's date as `(YYYY-MM-DD)`. Skip what is already there, and say what you added. Don't shape an idea or build from it, and never add one of your own. When a human writes feedback on the product page, leave their words as they are and sort each item with an outcome line that links where it went. "Product page" in `.livingspec/RULES.md` has the rest: an idea that needs a page, one a human promotes or drops, feedback outcomes, and a page you can't write to.

The skills are in `.claude/skills/spec-*/SKILL.md`. An agent without skill support reads the file and follows it. Never edit `.livingspec/`, `.claude/skills/spec-*` or `.github/workflows/living-spec.yml`: they are replaced on update.

<!-- living-spec:end -->
