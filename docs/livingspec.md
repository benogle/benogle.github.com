---
product: benogle.com
source: https://github.com/benogle/living-spec
project_docs: notion
product_page: https://app.notion.com/p/437abe5271fb8131b786dba97a3448bf
tracker: none
default_branch: master
spec_paths:
  - docs/spec/**
behavior_paths:
  - "*.html"
  - "*.markdown"
  - eleventy.config.js
  - wrangler.jsonc
  - package.json
  - package-lock.json
  - lib/**
  - _layouts/**
  - _posts/**
  - projects/**
  - css/**
  - js/**
  - images/**
  - favicon.*
  - apple-touch-icon.png
behavior_ignore:
  - "**/README.md"
notes:
  - lib/README.md
docs_ignore:
  - node_modules/**
  - _site/**
  - vendor/**
cap_spec_area: 150
cap_note: 80
cap_decision: 15
decision_log: year
---

# Living Spec config

The frontmatter above is read by `.livingspec/check.mts` and by the `spec-*` skills.

- `spec_paths`: where the spec lives.
- `behavior_paths`: code whose changes a user could notice. A PR that touches these needs a spec edit or a `Spec impact: none` line.
- `behavior_ignore`: files under `behavior_paths` that never need one, such as tests.
- `notes`: where architecture notes live.
- `docs_ignore`: markdown that the stray-doc and link checks should skip.
- `project_docs`: `notion` or `repo`. With `repo`, project docs live in `docs/projects/`.
- `tracker`: `none` means tasks are tracked as pull request links in the project doc.
- `decision_log`: `year` or `month`. How often the fold starts a new decision log. Switch to `month` when a year's log gets long. Logs already written stay as they are.

## Local overrides

None yet.

Each override names the rule it changes by id, says what replaces it, and gives the reason and the date. Overrides win over `.livingspec/RULES.md`.
