---
name: spec-audit
description: Audit the repo for drift - spec statements the code no longer matches, stale architecture notes, wrong project status, Roadmap lines already delivered, stray docs and an outdated Living Spec install - fold new decisions into the yearly log, then fix what is safe to fix and list the rest for a human. Use on the weekly schedule, or when asked to audit, check for drift or verify the docs.
---

# Weekly audit

The audit catches what the per-PR checks missed. Work on the default branch, up to date.

## 1. Run the check

`node .livingspec/check.mts`. Keep its findings.

## 2. Spec against code

For each spec area, take each statement and find the code or test that makes it true. Mark it:

- **Confirmed.** You found it.
- **Contradicted.** The code does something else.
- **Not found.** Nothing implements it.

Also note user-visible behavior in the code that no statement covers.

With more than ten areas, do the areas whose code changed since the last audit, plus the two that have gone longest without one.

Never fix a Contradicted or Not found statement yourself. RULE-4: a human decides whether it is a bug or a wrong spec.

## 3. Notes against code

Read each architecture note beside its module. Fix any line the code has made false, and cut lines that restate the code or list what a file contains. The code wins.

## 4. Status

Run `spec-land`.

## 5. Fold decisions

The Living Spec workflow folds decisions after each merge. Run `node .livingspec/fold.mts` here anyway: it does nothing when the workflow is keeping up, and it catches up when the workflow can't push, such as on a protected branch. It moves each decision that still has its own file into the log, numbers it, and repoints links to it. Keep what it changed for the audit PR. If it names files it could not fix, fix those by hand.

If it folded more than a week of decisions, the workflow isn't folding. Say so in the report.

No other pull request runs the fold. One that folds its own decision brings back the conflicts the fold exists to prevent, and the check rejects it.

## 6. Strays and stale work

- Markdown in the repo that isn't one of the five kinds, isn't on the map, isn't an idea's page that a line links to, and isn't the Feedback archive.
- Pages under the product page, outside Archive and the Feedback archive, that aren't project docs and that neither the product page nor a project doc links to. An idea's page whose line is gone is one of these.
- Projects in Building with no merged pull request in 14 days.
- Open questions older than 7 days.
- Open pull requests with no `Project:` line that look like part of a project.

## 7. Roadmap, ideas and feedback

These are questions for a human, not findings. Leave them out of the count, and out of step 10.

- Roadmap lines and ideas whose behavior the spec already describes, with the spec ids. Don't remove them: a human says whether the line is done.
- Ideas whose date is 90 days old or more. Ask of each: keep it, move it to the Roadmap, or drop it. When the human keeps one, set its date to that day. Never remove an idea yourself.
- Feedback Questions that have waited on the human for 14 days or more. Ask each one again.

## 8. Version

Compare `.livingspec/VERSION` with `VERSION` in the source repo named in `docs/livingspec.md`. If the install is behind, run `spec-adopt` to update it, as its own PR.

## 9. Report

If there is anything to fix, open one PR titled "Weekly audit" with the folded decisions and the fixes to notes, links and the map. Put `Spec impact: none — audit fixes to notes, decisions and the map` in its body, then the report:

- **Spec mismatches.** A table: the id, what the spec says, what the code does, and your lean (bug, or the spec is wrong). The human answers each. A bug becomes a fix PR. A wrong spec becomes a spec edit with a decision record.
- **Unspecified behavior.** What the code does that the spec doesn't say.
- **Strays and stale work.**
- **Roadmap, ideas and feedback.** The questions from step 7.
- **Findings: N** with the count by kind. This is the method's health number.

If there is nothing to fix and nothing to report, don't open a PR. Say "Audit clean" in one line.

## 10. Feed the method

If the same kind of finding has shown up in two audits running, run `spec-tune` on it. A rule is failing. When the fix belongs to every project and you can't make it in the source repo, `spec-tune` ends in an issue there, not only a line in this report.
