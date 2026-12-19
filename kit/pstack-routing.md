# Which pstack skill runs when

The person says the vision; nobody picks a skill. KIT 2026-12-17 (no one should have to think "should I use this skill now").
Sorted from a read of all 60 SKILL.md files in pstack 0.15.51. OWN 2026-12-17 (hook tests: the router names every
"auto" row, and this table matches `hooks/pstack-routes.mjs`).

How a pstack skill runs here: Claude reads `<pstack>/skills/<name>/SKILL.md` and follows it (the Skill tool refuses
them). The prompt router finds `<pstack>` and names the triggers, so this happens without a slash command.

- **auto**: the router names the situation; when it comes up, Claude reads the skill and follows it.
- **auto (via poteto-mode)**: a principle poteto-mode reads by itself when the situation comes up.
- **kit has it**: the kit's own tool does this job, so pstack's copy stays off and nothing runs twice.
- **by hand**: only when typed as `/pstack:<name>`.

Merged, not doubled: poteto-mode's "restate the goal" is the brief's Goal line; its verify step is the brief's
Check and the done gate's Checked / Not checked; its PR, shipping and babysit steps are the kit's draft PR.
Non-code work (video, Blender, art, music) gets the vision pass but uses the repo's playbooks and `blender-look`,
not poteto-mode.

| Skill | Sort | Runs when | Why |
|---|---|---|---|
| `sharpen` | auto | any new piece of work (the vision pass, before the brief) | turns a loose ask into what a top professional would do, so the vision becomes the prompt |
| `reframe` | auto | any new piece of work (the vision pass, terms only) | gives the expert words and neighbouring fields that change what gets built |
| `poteto-mode` | auto | code work, after the brief: the playbook that fits (feature, bug-fix, refactoring, prototype, perf-issue, investigation) | its playbooks hold the verification steps; merged with the brief and done gate, not run beside them |
| `architect` | auto | code that crosses a function boundary or adds a module | sketches types and module shape before code locks in the wrong one |
| `swarm` | auto | many independent pieces, or parallel coverage or exploration | fans out workers and returns one report |
| `arena` | auto | a non-trivial piece with several valid shapes | parallel candidates and a cross-judge beat one guess |
| `interrogate` | auto | a contested design, before it ships | adversaries must prove findings by running them; not a second review of every diff (/code-review does that) |
| `benchmark-checklist` | auto | a number you measured (speed, size, score), before you report it | checks the number measured the work and not something else |
| `unslop` | auto | prose a person reads: docs, guides, kit rules, PR text | cuts AI tells; nothing should read as generic or AI-made |
| `technical-writing` | auto | docs, READMEs, RFCs (PR text keeps the kit template: Before / After / How) | one writing standard for docs; the kit template wins for PRs |
| `typescript-best-practices` | auto | editing .ts or .tsx files | its own trigger; cheap to read, catches type slop |
| `tdd` | auto | a bug with a cheap local test target | failing test first when it is cheap; skipped when the test path is unclear |
| `blast-radius` | auto | a change to a piece many things depend on (an askFirst path, a folder note, a shared engine) | finds breakage beyond the diff and proves the one fact it is safe by running code |
| `figure-it-out` | auto | large, cross-cutting or unattended work that no playbook fits | scales rigor to the task and logs decisions |
| `how` | auto | a question about how code works or where something should live | answers from the code, with file pointers |
| `why` | auto | a question about why something is the way it is | cited read of decisions and tradeoffs from history |
| `teach` | auto | the person asks to really understand a change or subsystem | runs how and why and weaves one plain explanation |
| `statechart` | auto | the repo has a TLA+ or Lean model to check or draw | model checking only where a model exists |
| `principle-attack-the-premise` | auto (via poteto-mode) | two fixes sharing one premise failed the same check | poteto-mode reads it when this comes up |
| `principle-boundary-discipline` | auto (via poteto-mode) | wiring validation, error handling or adapters | poteto-mode reads it when this comes up |
| `principle-build-the-lever` | auto (via poteto-mode) | non-trivial edits, migrations or checks: build the tool that does or proves it | poteto-mode reads it when this comes up |
| `principle-encode-lessons-in-structure` | auto (via poteto-mode) | the same instruction or correction a second time | same rule as the correction lane (a check first, a rule second); poteto-mode reads it |
| `principle-exhaust-the-design-space` | auto (via poteto-mode) | a new interaction or architecture with no precedent | poteto-mode reads it when this comes up |
| `principle-experience-first` | auto (via poteto-mode) | product, UX or scope tradeoffs | poteto-mode reads it when this comes up |
| `principle-explain-the-number` | auto (via poteto-mode) | before trusting or reporting a measured number | poteto-mode reads it when this comes up |
| `principle-fix-root-causes` | auto (via poteto-mode) | debugging | poteto-mode reads it when this comes up |
| `principle-foundational-thinking` | auto (via poteto-mode) | before writing logic: core types and data shapes | poteto-mode reads it when this comes up |
| `principle-guard-the-context-window` | auto (via poteto-mode) | large outputs, long files, fan-out planning | poteto-mode reads it when this comes up |
| `principle-laziness-protocol` | auto (via poteto-mode) | sizing a diff, or tempted to add layers | poteto-mode reads it when this comes up |
| `principle-make-operations-idempotent` | auto (via poteto-mode) | commands or loops that must survive retries | poteto-mode reads it when this comes up |
| `principle-migrate-callers-then-delete-legacy-apis` | auto (via poteto-mode) | a new internal API while old callers remain | poteto-mode reads it when this comes up |
| `principle-minimize-reader-load` | auto (via poteto-mode) | code that is hard to trace | poteto-mode reads it when this comes up |
| `principle-model-the-domain` | auto (via poteto-mode) | stateful logic, or code that branches a lot | poteto-mode reads it when this comes up |
| `principle-never-block-on-the-human` | auto (via poteto-mode) | tempted to ask "should I" on reversible work | same rule as the brief (start without "go"); poteto-mode reads it |
| `principle-outcome-oriented-execution` | auto (via poteto-mode) | planned rewrites and migrations | poteto-mode reads it when this comes up |
| `principle-prove-it-works` | auto (via poteto-mode) | before declaring done | same rule as the done gate (Checked / Not checked on the real thing); poteto-mode reads it |
| `principle-redesign-from-first-principles` | auto (via poteto-mode) | a new requirement in an existing design | poteto-mode reads it when this comes up |
| `principle-separate-before-serializing-shared-state` | auto (via poteto-mode) | concurrent writers to one file, branch or key | poteto-mode reads it when this comes up |
| `principle-sequence-verifiable-units` | auto (via poteto-mode) | multi-step work, and how commits stack | poteto-mode reads it when this comes up |
| `principle-subtract-before-you-add` | auto (via poteto-mode) | sequencing an addition or refactor | poteto-mode reads it when this comes up |
| `principle-test-behavior-not-implementation` | auto (via poteto-mode) | writing or keeping a test | same rule as the kit (behaviour-first tests); poteto-mode reads it |
| `principle-type-system-discipline` | auto (via poteto-mode) | designing types or signatures | poteto-mode reads it when this comes up |
| `in-your-own-words` | kit has it | never by itself | the brief's Goal line is the restatement; a second one is noise |
| `recall` | kit has it | never by itself | session-brief and the job handoffs bring the context back |
| `reflect` | kit has it | never by itself | rules-from-notes routes learnings to rules and checks |
| `correct` | kit has it | never by itself | the correction lane and the weekly rules-from-notes turn repeats into checks |
| `no-comments` | kit has it | never by itself | /code-review is the review pass; Comment Sicko would be a second one |
| `show-me-your-work` | kit has it | never by itself | the brief's Choices made and the handoff carry the decision trail |
| `bro` | by hand | typed: /pstack:bro | restates the last reply in plain words |
| `ketchup` | by hand | typed: /pstack:ketchup | catch-up after time away; each turn already ends with what to check |
| `ketchup-video` | by hand | typed: /pstack:ketchup-video | the same catch-up as a short video; costly |
| `poteto-help` | by hand | typed: /pstack:poteto-help | help picking a pstack skill |
| `setup-pstack` | by hand | typed: /pstack:setup-pstack | one-time model and budget setup |
| `automate-me` | by hand | typed: /pstack:automate-me | writes a personal -mode skill; the kit already is one |
| `no-prose` | by hand | typed: /pstack:no-prose | a big audit of agent-facing prose; worth a session of its own |
| `create-verification-skill` | by hand | typed, in a repo with no scripted way to drive its app | writes a new skill into the repo; a setup job, not a per-task step |
| `maintain-verification-skill` | by hand | typed, now and then, in a repo that has one | periodic audit of that skill |
| `create-formal-verification-skill` | by hand | typed, for a race or protocol worth proving | formal methods; rare and costly |
| `maintain-formal-verification-skill` | by hand | typed, after code under a formal model changed | only where a formal model exists |
| `make-bot-ui` | by hand | typed, for a UI that wakes a Grok Bot over a webhook | no kit repo does that |

A pstack update with new skills: sort each new one here and in `hooks/pstack-routes.mjs` (the test lists any
installed skill missing from both).
