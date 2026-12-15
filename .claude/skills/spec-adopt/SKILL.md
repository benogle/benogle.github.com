---
name: spec-adopt
description: Install Living Spec in this repo and generate its first spec, notes, decisions and project docs from the existing code and docs, or update an existing install to a newer version. Use when asked to adopt, install, set up or update Living Spec.
---

# Adopt or update Living Spec

The procedure has one home: `ADOPT.md` in the Living Spec repo. This skill gets you a copy of that repo and sends you there.

1. Find the source. Use `source` in `docs/livingspec.md` if that file exists. Otherwise use the URL the human gave, or `https://github.com/benogle/living-spec`.
2. Get a checkout outside this project's working tree. Use one that is already on disk if there is one, such as a sibling folder. Otherwise clone it into a scratch directory. In a Claude cloud session, add the repo to the session first if the clone is refused.
3. Read `ADOPT.md` in that checkout and follow it from the top. It decides whether this is a new project, an existing project or an update.

Never copy files from the checkout by hand. The installer does it, and it records what it wrote so the check can tell when a managed file was edited.
