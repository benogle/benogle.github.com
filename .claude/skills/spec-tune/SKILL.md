---
name: spec-tune
description: Turn feedback about the docs or the Living Spec process into a rule change - a local override for this project, or a change upstream for every project. Use when a human corrects how docs are written or how the process runs, when an audit finding keeps recurring, or when a "Spec impact - none" line turned out to be wrong.
---

# Tune the method

## 1. Name it

Say what the feedback is in one sentence, and which rule in `.livingspec/RULES.md` it is about, by id. If no rule covers it, say which rule would have prevented it.

If the feedback is about what a doc says, and not about how docs get written, this isn't a tune. Fix the doc in a normal PR.

## 2. Decide the scope

**This project only.** Change `docs/livingspec.md`:

- A value such as a size cap or a path changes in the frontmatter.
- A rule changes under "Local overrides": the rule's id, what replaces it, why, the date and who asked.

**Every project.** Change the source repo named in `docs/livingspec.md`: edit `RULES.md`, the skill or the template, add a `CHANGELOG.md` entry, and bump `VERSION`. If adopting projects must do something when they update, say so in the changelog entry under "Projects must". If this project can't wait for the release, add a local override as well and remove it when the update lands.

**Every project, and you can't change the source repo.** You may have no access to it, or the change may need discussion first. Open an issue on the source repo instead, so the feedback isn't lost in a chat:

- Search its open issues first. If one covers the same thing, add what happened here as a comment.
- Give the rule's id, what happened, and a proposed wording. Use the repo's feedback template if it has one.
- Write it so it makes sense without this project. Leave out the product's name, its code and anything private: the source repo may be read by people who can't see this one.
- If this project can't wait, add a local override and link the issue from it.

If you can't open an issue either, give the human the text to file.

When you can't tell, make it local and say in the PR that it might belong upstream.

## 3. Keep the method small

RULE-17: sharpen or replace a rule before adding one. If you must add one, name a rule that could go.

## 4. Open the PR

A human approves every rule change. If the change reverses something a human decided earlier, add a decision record that supersedes the old one.

Never edit a managed file in the project to make the change. It will be overwritten on the next update.
