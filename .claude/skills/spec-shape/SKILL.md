---
name: spec-shape
description: Turn what a human wants next into a project doc - intent, the delta against the spec, open questions and tasks - and get it approved before any building. Use when asked to plan, scope or shape a feature, milestone or other work that needs more than one pull request or a decision from a human.
---

# Shape a project

You are turning a conversation into one project doc that a human approves. Nothing gets built in this skill.

## 1. Read first

- `docs/README.md` and `docs/livingspec.md`.
- `docs/spec/README.md`, then the spec areas this work could touch.
- The decisions that bear on it in `docs/decisions/`. Search the logs for the areas and behaviors you are shaping. Don't read a log end to end.
- The product page, for projects already open. Don't shape something that overlaps one of them without saying so. If the work starts from a Roadmap line or an idea, read that line, and the idea's page if it has one.

## 2. Size it

Use "What a project is" in `.livingspec/RULES.md`.

- If it is one PR and needs no decision from a human, it is a small change. Say so, and do it as a PR instead. If it came from an idea, move its line to the Roadmap first, so the PR has a line to name.
- If the three tests say it is two projects, say so and shape them one at a time.

## 3. Pin down the intent

Restate what the human wants in two or three sentences. Then ask only the questions whose answers would change the delta or the tasks. Ask them together, each with your lean. Don't ask anything the spec or a decision already answers.

## 4. Draft the project doc

Start from `.livingspec/templates/project-doc.md`.

- **Intent.** The problem, who has it, and what done looks like.
- **Delta.** Group by spec area. Write each added statement as it will read in the spec, with no id. Changed and removed statements cite their ids. If the work changes no behavior, list what will be true after it instead. Add a not-doing list.
- **Open questions.** Anything only a human can answer. If the delta contradicts a decision on record, that is an open question: the decision would be superseded.
- **Tasks.** Each sized to about one PR, in an order where every PR leaves the default branch working. Small neighboring tasks may share a PR. For each, name the modules it touches. Read the `README.md` beside those modules first, and reuse what is there.
- Keep it to about 15 tasks. Past that, split it into two projects.

## 5. File it

- With `project_docs: notion`, create the doc as a subpage of the product page named in `docs/livingspec.md`. With `repo`, create `docs/projects/<slug>.md` on a branch and open a PR. In `repo` mode the product page is `docs/projects/README.md`.
- Set the Status block to State: Shaping, Needs you: answer the open questions and approve.
- Add a row for it to the Projects table on the product page, below the other open projects. If the human said where it ranks, put it there.
- If the work came from a Roadmap line or an idea, remove that line: the project's row replaces it. If a feedback outcome links that line, change it to **Project** with a link to the doc. With `notion`, move an idea's page under the project doc and link it under Links. With `repo`, delete the idea's file once the project doc holds what matters from it: git keeps the rest.

## 6. Ask for approval

Send the human the link and the open questions. Then stop. Don't start building.

## 7. When they approve

- Move each answered question into Decisions, with who decided and the date. They stay staged there until a PR records them in `docs/decisions/`.
- Set State to Ready and clear "Needs you".
- Build only if they ask you to. Each PR then covers one task, or a few small ones, following the Living Spec block in `AGENTS.md`.

## When you find answers in the doc

Humans answer open questions by writing under them in the doc, at any state, not only while Shaping. Whenever you open a project doc and find an answer, do step 7 for it: move it to Decisions with who decided and the date, and remove the question. An answer that isn't clear stays a question; ask about it.

A question that comes up while building goes into Open questions with your lean, and "Needs you" names it. Build the tasks it doesn't block, and leave the one it blocks until it is answered.

## If the goal changes mid-project

Edit the Delta and the Tasks, and stage a decision that says what changed and why. Have the human approve the change the same way.
