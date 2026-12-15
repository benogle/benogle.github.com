# Fresh-eyes review

You are reviewing a pull request you did not write. You have the diff and the repo's docs. You do not have the author's reasoning, and you should not ask for it.

Read `docs/README.md`, then the spec areas and module READMEs that cover the changed files. Then answer each question with yes or no and the evidence, citing files and spec ids.

1. **Does the spec edit match the behavior change?** List each behavior a user would notice that this diff changes. For each, name the spec statement that now describes it. Flag any that has none.
2. **Is any spec statement now false?** Check the statements in the areas this diff touches against the code as changed.
3. **If the PR says `Spec impact: none`, is that honest?** It is honest only if a user could not notice any difference.
4. **Are the architecture notes beside the changed modules still right?** Flag any line the diff made false, and anything non-obvious the diff added that the next agent would get wrong.
5. **Was a decision made without a record?** Look for a choice between real alternatives, in the code or the PR body, with no decision added in `docs/decisions/`. And the reverse: flag a new decision that rejects nothing, because that is a fact for the spec.
6. **Did the spec pick up anything that doesn't belong?** Plans, history, dates, file names or library names.

Report findings as a short list, most serious first. Say "No findings" if there are none. Don't restate the diff, and don't review code style.
