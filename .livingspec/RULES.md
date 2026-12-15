# Living Spec rules

Living Spec keeps a project's docs true without a human maintaining them. It splits docs by tense, gives every fact one home, and puts the checks outside the agent that did the work.

This file is the whole method. In a project that has adopted Living Spec it is installed at `.livingspec/RULES.md`, with templates in `.livingspec/templates/` and procedures in `.claude/skills/spec-*/SKILL.md`. Paths below are written as they appear in an adopting project.

## The model

| Doc | What it says | Where it lives | It changes when |
| --- | --- | --- | --- |
| Spec | What the product does now and why, at the level a user would notice | `docs/spec/`, one file per product area | A PR that changes behavior merges |
| Architecture note | How a module is put together and what must stay true | A `README.md` beside the module | A PR that changes the module merges |
| Decision | Why a choice was made, by whom and when | `docs/decisions/`, one log per year or month | A decision is made |
| Project doc | What's next: the delta against the spec, the tasks, the status | The product's page in the doc system | It is shaped, and each time a PR lands |
| Map | Every source of truth and what it is the authority for | `docs/README.md` | A source is added or retired |

Three questions sort any fact:

- Would a user notice if it changed? It belongs in the spec.
- Would only a developer notice? It belongs in an architecture note.
- Might someone re-argue it, or undo it by accident? It is a decision.

## Rules

Each rule has an id so that overrides, decisions and feedback can cite it. Each has a reason so you can judge the cases it didn't foresee.

### Truth

- **RULE-1** Every fact has one home. Everything else links to it. *Two copies drift, and then nobody knows which is right.*

- **RULE-2** The spec describes the default branch and nothing else. Planned behavior stays in a project doc until its PR merges. The spec holds no plans, history, dates, file names or library names. *A spec that mixes "is" with "will be" can't be trusted for either.*

- **RULE-3** A PR that changes behavior a user would notice edits the spec in the same PR. A PR that doesn't says so in its body: `Spec impact: none — <reason>`. *The spec stays true only if it can't merge late.*

- **RULE-4** The spec is prescriptive. If the code and the spec disagree and your task isn't to change that behavior, stop and raise it with a human. Never edit the spec to match the code on your own. *A mismatch is either a bug or an unrecorded decision, and only a human knows which.*

- **RULE-5** Architecture notes are descriptive. If the code and a note disagree, the code wins: fix the note in the same PR. *Notes exist to save the next reader time, not to bind the code.*

- **RULE-6** Decisions are append-only. To reverse one, add a new decision that supersedes it. The only edits allowed to an old decision are its status, and the fold repointing its links. *The record of why is only useful if it is never rewritten.*

- **RULE-7** Record a decision when a human chooses between options, or when you make a technical choice someone could reasonably undo by accident. Every decision names an alternative it rejected: a choice with none is a fact, and goes in the spec with its reason. *Most decisions are lost because nobody wrote them down at the moment they were made, and a log padded with facts stops being read.*

- **RULE-8** There are five kinds of doc. Don't create a sixth, and don't put a doc anywhere this file doesn't name. A new source of truth outside the repo, such as a design file, gets a row in the map. *The problem this method solves is a scatter of docs.*

- **RULE-9** Status is computed from pull request state. Never write or edit it by hand. *Hand-written status is stale the moment someone forgets.*

### Work

- **RULE-10** Size the ceremony to the work. See "Sizes" below. *Process that costs more than the change gets skipped, and then all of it gets skipped.*

- **RULE-11** Work on a project starts only after a human approves its project doc. *Approval is the one place a human steers before code exists.*

- **RULE-12** A PR names what it delivers: its project and every task it covers, or the Roadmap line it finishes. A task is sized to one PR, and one PR may cover several small tasks when splitting them would only add review overhead. *Status and the Roadmap stay true without a human only if every PR says what it is for.*

- **RULE-13** Before opening a PR, run the check and get a fresh-eyes review. See "Enforcement". *An author checks what they meant to do. A reviewer checks what they did.*

- **RULE-14** After a PR merges, run `spec-land`. It takes a finished line off the Roadmap, archives addressed feedback, and closes a project after its last task merges. *What's-next content left in place after its work has landed is a stale doc.*

- **RULE-15** Read before you write: the map, the spec areas you will touch, and the notes beside the modules you will touch. Read only those. When shaping, name the modules the work will touch. *Agents that skip this write duplicates of code that already exists.*

### Upkeep

- **RULE-16** Never edit a managed file in a project: `.livingspec/**`, `.claude/skills/spec-*/**`, `.github/workflows/living-spec.yml`, or the block between the `living-spec` markers in `AGENTS.md`. A change for one project goes in `docs/livingspec.md` as an override. A change for every project goes upstream. *Managed files are replaced on update, so local edits vanish.*

- **RULE-17** Feedback about the docs or the process becomes a rule change through `spec-tune`: an override in this project, a change to the source repo, or an issue on the source repo when you can't make that change yourself. A new rule should replace or sharpen an old one. *A method that only grows turns into the mess it was meant to fix.*

- **RULE-18** Keep every doc under its size cap. When a doc passes its cap, split it or cut it. *Reviewing markdown is harder than reviewing code, so there must be little of it.*

## Doc formats

Templates for each are in `.livingspec/templates/`. Size caps count lines that have text.

### Spec area: `docs/spec/<area>.md`

- One file per product area. Areas follow the product, never a project or a ticket.
- Four sections: **Purpose** (who it is for and why it exists), **Behavior** (present-tense statements a person could check), **Limits** (what must always hold) and **Deliberately not** (what the product refuses to do, and why).
- Each statement starts with a bold id: `- **EDITOR-7** A new widget opens with the last-used template.` The prefix is declared in the file's frontmatter and is unique to the area.
- A new statement takes the next unused number in its area, in the PR that adds it. An id is never reused. When a statement is removed, its id is listed under the file's `## Retired ids` heading and stays there for good.
- Give a statement its reason when the reason isn't obvious. Link to a decision when the reason is long.
- Put a blank line between statements. Git treats edits to neighboring lines as one conflict, and the blank line lets two pull requests that edit neighboring statements merge cleanly.
- If a merge still conflicts in a spec file, read it as a signal. When both sides changed the same statement, two changes collided on one behavior: settle what the product should do before you pick the words. When both sides added a statement at the same place, which the blank lines don't prevent, keep both and give yours the next unused number.
- Two pull requests can each add a statement with the same id and still merge cleanly. The check runs again on the default branch and fails there. The later pull request's statement takes the next unused number, in a fix of its own.
- Cap: 150 lines.
- `docs/spec/README.md` lists every area, one line each, and holds the product principles that cut across areas. Keep the areas a list and not a table: a formatter re-pads every row of a table when one cell changes.

### Architecture note: `<module>/README.md`

- One per module boundary, not one per folder.
- Four sections: **Purpose**, **How it works** (only what isn't obvious from the code), **What must stay true** (each with its reason) and **Gotchas**. Link to decisions.
- Every line passes one test: would the next agent get this wrong without it?
- Repeat nothing the code already says. No file listings, no API reference, and no line that says what a file contains: every pull request that touches the file would edit that line, and they would all conflict.
- Cap: 80 lines.
- `AGENTS.md` at the root keeps only what crosses modules: how to run checks, environment rules, and the Living Spec block.

### Decision: `docs/decisions/`

- A new decision is its own file, `docs/decisions/YYYY-MM-DD-title.md`, named after its date and its title. It has no number yet. A new file can't conflict with another pull request.
- It starts with a title that states the decision, in plain text. The next line gives the date, who decided, the kind (product or technical) and the status (accepted, or superseded by a link), separated by ` · `. Then come labelled lines: **Why** and **Rejected** always, **Context** and **Decision** when the title doesn't carry them.
- The fold, `node .livingspec/fold.mts`, moves each decision file into the log for its year, `docs/decisions/YYYY.md`. It gives the decision the next four-digit number and repoints every link to it. Numbers are never reused. With `decision_log: month` in the config the logs are `docs/decisions/YYYY-MM.md`: use it when a year's log grows past a few hundred lines.
- Only the fold writes a log. The Living Spec workflow runs it after every merge to the default branch, one run at a time. `spec-audit` runs it where the workflow can't push, and `spec-adopt` runs it once. A pull request never runs it. With one writer the log never conflicts and two decisions never take the same number.
- Read the decisions that bear on your work, not the whole log: search it for the area or the behavior.
- In code, and in a doc outside a link, cite a decision by its title, never by a number or a path: a new decision has no number until it is folded, its file moves, and nothing keeps either right there. In a doc, a link to a decision may show its number. The fold keeps a linked number right, and the check warns when the text and the link disagree.
- Link to a decision's file until it is folded, and to its entry in the log afterwards. The fold changes the links for you.
- To supersede a decision, add a new one and point the old one's status at it. That status is the only part of a log a pull request may edit.
- Cap: 15 lines for one decision.

### Map: `docs/README.md`

- One table: source, what it is the authority for, where it is.
- It lists the spec, the decisions, the product page, and every source outside the repo.
- A doc that isn't on the map and isn't one of the five kinds is a stray. Move its content to the right home and delete it, or add it to the map with what it is the authority for. Deleting applies to files in the repo, where git keeps the history. A doc outside the repo gets a banner that says it is historical, and is never deleted.

### Project doc

One page per project, with these sections in this order:

1. **Status.** Generated. What landed, what is in flight, what needs a human. It is the only part nobody edits by hand.
2. **Intent.** The problem, who it is for, and what done looks like.
3. **Delta.** Statements added, changed and removed, grouped by spec area. Changed and removed statements cite ids. New statements have no id yet. A not-doing list. Work that changes no behavior lists what will be true after it instead.
4. **Open questions.** Questions only a human can answer, each with the agent's lean. The human answers in the doc, under the question. The next agent to open the doc moves each answered question to Decisions.
5. **Decisions.** Staged here until a PR records them in `docs/decisions/`.
6. **Tasks.** Grouped by milestone. Each task is sized to one PR, has a short id such as `T3`, names the modules it touches, and links its PR once one exists.
7. **Links.** Designs and anything else the work needs.

A project doc is a staging area. It closes when every line of its delta is in the spec or was dropped, and every staged decision has a record.

## What a project is

A project is one outcome with a finish line. It has one project doc and one owner, and it ends. A product runs many projects at once.

Three tests decide how to chunk work:

- Could one part finish while the other keeps going? They are two projects.
- Do the parts have different owners or approvers? Two projects.
- Would you want one status line for all of it? One project.

Start coarse. Split a project when its doc gets unwieldy: more than about 15 open tasks, or two people steering it.

### Sizes

| Size | Example | What it needs |
| --- | --- | --- |
| Small change | A bug fix, a copy tweak, a refactor | No project doc. One PR that carries its spec edit or its `Spec impact: none` line, and names its Roadmap line if it has one |
| Project | A feature or milestone that spans several PRs, or needs a decision from a human | One project doc, approved before building |
| Program | Several projects toward one goal | A heading on the product page that groups the project docs. No new doc kind |

A batch of bug fixes with a shared goal is a project. Unrelated bug fixes are small changes.

## The loop

1. **Shape** (`spec-shape`). A human says what they want. The agent reads the spec and the decisions, and drafts the project doc.
2. **Approve.** The human answers the open questions in the doc and approves. Each answer becomes a staged decision. A question that comes up during Build goes back into Open questions the same way, and the task it blocks waits.
3. **Build.** One PR per task, or one PR for a few small tasks. The PR carries the code, the tests, the spec edit, any notes it made stale, any decision records, and its Project and Task lines.
4. **Check.** The PR check runs in CI. A fresh-eyes review runs before the PR is ready.
5. **Land** (`spec-land`). After a merge, status is recomputed and a finished line leaves the Roadmap.
6. **Close** (`spec-land`). After the last task, the delta and decisions are verified and the project doc is archived.

`spec-audit` runs weekly beside the loop. `spec-tune` turns feedback into rule changes.

## Enforcement

### PR check

`node .livingspec/check.mts` runs in CI on every pull request and blocks the merge when it fails. It runs again on the default branch after each merge, because two pull requests that each passed can merge into a duplicate. Run it yourself before you open a PR. It checks:

- Files under `behavior_paths` changed with no change under `spec_paths` and no `Spec impact: none — <reason>` line in the PR body. The reason is required.
- Spec ids are unique, match their area's prefix, and are never reused. An id that disappears must appear in **Retired ids**.
- Spec statements have a blank line between them. `node .livingspec/check.mts --fix` adds the lines, and turns an areas table with the columns Area, File, Prefix and What it covers into a list.
- Every spec area is listed in `docs/spec/README.md`.
- A new decision is its own file, named after its date and title. It says why, and names an alternative it rejected.
- No decision is edited apart from its status and where its links point, none is deleted, and one enters a log only through the fold.
- Relative links in docs resolve, a link into a decision log names a decision that is there, and a link's text names the same decision number as the link.
- No file under `behavior_paths`, apart from markdown, cites a decision by its number or its file. This one is a warning.
- Size caps hold.
- No markdown doc was added outside the five kinds and the map. Files under `.livingspec/`, `.claude/` and `.github/` are tooling, not docs, and are skipped.
- Managed files match what the installer wrote.

### Fresh-eyes review

Before a PR is ready, a reviewer that did not write it answers the questions in `.livingspec/review.md`, given only the diff and the docs. In Claude Code, start a subagent for this and give it the diff, not your reasoning. Fix what it finds, or say in the PR why you didn't.

### Weekly audit

`spec-audit` compares the spec with the code, the notes with the code, project status with the pull requests, and the Roadmap with the spec. It fixes notes and status itself, folds any decisions the workflow left, and lists spec mismatches for a human. It also asks about Roadmap lines the spec already covers and about old ideas. The number of findings each week is the method's health number.

## Status

A task's state comes from its pull request:

| Pull request | Task state |
| --- | --- |
| None | Not started |
| Open, including draft | In progress |
| Merged | Done |
| Closed without merging, and no other PR | Not started |

A pull request that covers several tasks sets the state of each of them.

A human can mark a task Dropped by saying so. Record who and why beside the task.

A project's state comes from its tasks: **Shaping** until approved, **Ready** when approved with nothing started, **Building** once any task is in progress or done, **Done** when closed, **Dropped** when a human drops it.

## Outside the repo

Project docs live in the doc system named by `project_docs` in the config.

With `notion`, the structure is:

- A **Products** page lists every product.
- Each product has a **product page**. See "Product page" below.
- Each project doc is a subpage of its product page. Closed projects move under an **Archive** subpage and get a banner saying they are historical.
- Addressed feedback moves under a **Feedback archive** subpage.

With `repo`, project docs are markdown files in `docs/projects/`, closed ones move to `docs/projects/archive/`, an idea's page is a file in `docs/projects/ideas/`, the Feedback archive is `docs/projects/archive/feedback.md`, and `docs/projects/README.md` is the product page. Use this when there is no doc system.

Nothing in a doc system has branches, so only what's-next content lives there. It is safe for that content to be ahead of the code.

### Product page

One page per product, with these sections in this order:

1. One line on what the product is, then **Links**: the repo, the map, designs.
2. **Projects.** Generated, apart from the order of the open rows. One row per project, with its status. Open projects come first, in priority order with the one that matters most at the top. Closed projects, Done or Dropped, follow, the most recently closed first. Where program headings group the projects, each heading has its own table and the order holds within it.
3. **Roadmap.** Work a human has decided to do that isn't a project yet: work nobody has shaped, and small changes waiting their turn. One line each.
4. **Ideas.** What a human is considering and hasn't decided to do. One line each, ending with its date in brackets, `(YYYY-MM-DD)`: the day it was written down, or the day a human last chose to keep it.
5. **Feedback.** What a human noticed using the product, in their own words, under a heading with the day they wrote it, such as "Feedback 2026-11-29". Only open feedback is here: what is addressed moves to the **Feedback archive** subpage.
6. **Product information.** Anything about the product that isn't a software doc, as subpages.

The order of the open projects is the human's. They set it by moving a row, or by telling you where a project ranks: then you move the row and say that you did. A new project goes below the other open ones, and `spec-land` keeps the order it finds. When a project is closed or a human drops it, its row moves to the top of the closed ones. *An open project has no date to sort by, and only a human knows which one matters most.*

The Roadmap and Ideas each have a way in and a way out, so neither turns into a list nobody trusts:

- When a human decides on work that nobody starts now, write it on the Roadmap. When a human floats an idea without asking for it to be built, write it under Ideas. Say what you wrote. When you can't tell which it is, it is an idea, because an idea promises less. *What a human wants next is lost when it stays in a chat.*
- Don't shape an idea, and build nothing from it. *An idea that gets built was never agreed.*
- Only what a human said goes on either list. Your own suggestions go where they already do: an open question, the audit report, or an issue. *A list that agents add to stops being read.*
- A Roadmap line leaves when `spec-shape` turns it into a project doc, when the PR that names it merges, or when a human drops it. A line that takes more than one PR to finish is a project: shape it.
- An idea leaves only on a human's word: it moves to the Roadmap and loses its date, it is shaped into a project, or it is dropped. An idea a human asks you to build as a small change moves to the Roadmap first, so that the PR has a line to name. `spec-audit` asks about an idea when its date is 90 days old or more.
- An idea that needs more than a line gets a page of its own under the product page's **Ideas** subpage, linked from its line. Create it when a human gives you more than a line, and put in it what they said. It has no template and no cap, and it is the authority for nothing. It is part of the product page: it isn't a sixth kind of doc, and it isn't a stray while a line links to it.
- An idea's page follows its line. It stays linked when the line moves to the Roadmap, and it moves under the project doc when the line is shaped. When the line is dropped, or the PR that names it merges, the page moves under Archive with a banner: "Historical. Dropped on <date>." or "Historical. Delivered on <date>. Current behavior lives in the spec."

Feedback has a way in and a way out too:

- A human writes feedback however they like, under a dated heading in Feedback. Never reword, reorder or tidy what they wrote. *Feedback is worth most when it costs the human nothing to give.*
- Sort each item the first time you read it, with an outcome line in italics under it that links where it went. An item that holds several asks gets one line per ask. *An item with no outcome was read and lost.*
- An item that asks for a change becomes a **Roadmap** line, because the feedback is the human's decision to want it. One that wonders without asking becomes an **Idea**. One about the docs or this process is a **Tune**, through `spec-tune`. One you can't place is a **Question**, with what you asked and any designs to pick from. **Won't do** is only ever a human's word. *Sorting writes down what the human said, so it decides nothing for them.*
- The outcome follows the work. When `spec-shape` turns the item's Roadmap line into a project, the outcome becomes **Project** with its doc. When the pull request that finishes the line merges, `spec-land` adds that pull request to the outcome. When the human answers a Question, the outcome becomes what the answer leads to.
- An item is addressed when each of its outcomes is final: its Roadmap line was finished by a merged pull request, its Project was shaped, its Idea was written, its Tune was made or filed as an issue, or a human said Won't do. *From then on the spec, the project doc or the Ideas line holds it, so the item itself is history.*
- `spec-land` moves each addressed item to the **Feedback archive** subpage, under the same dated heading, with its outcome lines. A dated heading leaves the product page when its last item has moved. Nobody edits the archive after the move, and it is the authority for nothing. Like an idea's page, it is part of the product page, not a sixth kind of doc.

If you can't write to the product page, give the human the line to paste.

With `repo`, the product page and an idea's page are files, so these edits ride in pull requests. The PR that finishes a Roadmap line removes the line itself. A new line goes in the PR you are working on, or in one of its own when there is none. Where a page would be moved or archived, an idea's file is deleted, because git keeps it. Addressed feedback still moves to its archive file, because the outcome lines are the record of how each item was read.

## Config and overrides

`docs/livingspec.md` holds the project's config in its frontmatter and its local overrides in its body. An override names the rule it changes by id, says what replaces it, and gives the reason and the date. Overrides win over this file.

## Updating

Managed files are replaced by running the installer again from a newer copy of Living Spec. `spec-adopt` does this, reads the changelog for anything the project must change, and opens a PR. `.livingspec/VERSION` records the installed version.
