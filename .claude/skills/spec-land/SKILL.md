---
name: spec-land
description: Recompute the status of every open project from pull request state after a merge, take finished lines off the Roadmap, archive addressed feedback, and close a project once its last task has landed. Use after a pull request merges, when asked for project status, or when asked to sync, land or close a project.
---

# Land and close

Status is computed, never written by hand. This skill is safe to run at any time and gives the same result each time.

## 1. Find the open projects

Read the Projects table on the product page named in `docs/livingspec.md`. With `project_docs: repo`, the product page is `docs/projects/README.md`. Take every project that isn't Done or Dropped. If a project doc exists under the product page with no row in the table, add its row below the other open projects. If a row's doc is already closed and archived, an earlier write failed: set the row from the doc.

## 2. Match pull requests to tasks

For each project, gather:

- The pull requests already linked in its Tasks tables.
- Open and recently closed pull requests in the repo whose body has a `Project:` line that points at this doc. Their `Task:` line says which task. It may list several ids separated by commas, such as `Task: T2, T3`, and each listed task takes its state from that pull request.

A pull request that names the project but no task, or a task that doesn't exist, goes in a table headed "Unplanned work" at the end of Tasks. Note it under "Needs you", because the Delta may need a line for it.

## 3. Compute

Set each task's state from its pull request, using the Status table in `.livingspec/RULES.md`. Fill in the pull request link. Leave Dropped tasks alone.

Set the project's state from its tasks.

## 4. Rewrite the Status block

- State.
- Progress: tasks done out of tasks not dropped.
- Last landed: the title, number and merge date of the most recent merged pull request.
- In flight: the open pull requests.
- Needs you: unanswered open questions, pull requests waiting for review, an approval that is pending. Write "nothing" when there is nothing.

Then update the project's row in the Projects table on the product page. Leave the open projects in the order you found them: that order is the human's priority. If a Done or Dropped row sits among them, move it below them, to the top of the closed ones. Leave the other closed rows as they are.

Touch nothing else. Intent, Delta, Open questions and Decisions change only through `spec-shape`.

## 5. Close a project whose tasks are all Done or Dropped

Verify before closing:

- Every line of the Delta is in the spec. Find the statement and note its id beside the line. A line that was dropped needs a human's say-so, recorded beside it.
- Every staged decision has a record in `docs/decisions/`.

If a line is missing from the spec and the behavior is on the default branch, open a small PR that adds it. If the behavior isn't there, the project isn't done: add a task for it and don't close the project.

Then close:

- Set State to Done.
- Put a banner at the top: "Historical. Closed on <date>. Current behavior lives in the spec."
- Move the doc under the product page's Archive subpage, or to `docs/projects/archive/`.
- Update the product page's row, and move it below the open projects, to the top of the closed ones.

## 6. Clear the Roadmap

Read the Roadmap on the product page. Take the pull requests that merged since this skill last ran, or in the last 14 days when you can't tell. Of those, use the ones whose body has a `Roadmap:` line that names a line. One that holds only the template's comment, or says "none", names nothing.

- Find the Roadmap line that starts with those words. Remove it only when it is the one match, and the pull request's title and spec edit plainly cover the whole line. It needs no banner and no archive: the behavior now lives in the spec. If the line links to an idea's page, archive that page as "Product page" in `.livingspec/RULES.md` says.
- If no line matches, it is already gone. Do nothing.
- If more than one line matches, or the pull request covers only part of the line, remove nothing and say so in the report. A human decides.
- Leave a line alone while its pull request is open, and when it closed without merging.
- With `project_docs: repo`, the pull request removed its own line. If it didn't, remove the line with your status update.

Never remove a Roadmap line that no merged pull request names.

## 7. Archive addressed feedback

Read the Feedback section on the product page. Sort any item that has no outcome line yet, as "Product page" in `.livingspec/RULES.md` says. Sorting writes Roadmap lines, Idea lines and Questions. It never opens a pull request or shapes a project.

For each Roadmap line you removed in step 6, find the feedback outcome that links it and add the pull request that finished it.

Then move each addressed item to the Feedback archive subpage, or to `docs/projects/archive/feedback.md` with `project_docs: repo`. An item is addressed when every outcome line under it is final:

- **Roadmap**: the pull request that finished its line merged. A line still on the Roadmap isn't final.
- **Project**: its doc exists.
- **Idea**: its line was written.
- **Tune**: its override or upstream change merged, or its issue was filed.
- **Won't do**: a human said so.

A **Question** is never final. When the human has answered under it, replace it with the outcome their answer leads to.

Move the item with its outcome lines, under the same dated heading in the archive, creating the heading if it isn't there. Copy the human's words as they are. When a dated heading on the product page has no items left, remove it.

## 8. Report

One line per project: its state, its progress, and what it needs from a human. Then the Roadmap lines you removed, the feedback items you sorted and archived, and the feedback still waiting on the human.

If a write to the product page or to a project doc failed, say which page and what it should say, so that a human knows it is behind.
