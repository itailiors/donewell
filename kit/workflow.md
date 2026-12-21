# How we work (every repo)

The hooks installed by `install.mjs` enforce the first five; the rest are habits the skills follow.

1. **Brief first.** Loose talk becomes a brief (Goal / Known / Done = / Check / Not in this round / Choices made),
   shown in a few lines, then work starts. Tiny clear changes skip it. (`prompt-router`, `brief-gate`)
2. **Done means checked.** "Checked:" (what ran, with results) and "Not checked:" (what the person should try), and
   the brief's Done = test run on what is delivered. For code, a test, build, render or run of the program has to show
   in the session after the last change, and pass (or the reply says plainly that it fails, or "Done = not run: <why>").
   (`done-gate`) OTHERS 2026-12-20
3. **Handoffs, one per job.** Past ~150k tokens, the job's handoff goes in `.claude/state/handoffs/<job>.md` with
   `Job:` and `Branch:` lines. A new session picks it up by itself only on that branch; other jobs' handoffs are
   listed, not taken. (`done-gate`, `session-brief`) KIT 2026-12-16
4. **Sessions in the repo's own folder.** Start sessions in the repo folder, not in a parent folder of repos. A
   session that does start there names `Repo:` in its brief; edits in other repos are blocked, and the handoff goes
   in that repo. Parallel jobs in one repo each get a worktree (`git worktree add ../<repo>-<job> -b claude/<job>`). KIT 2026-12-16
5. **Ask first** only before deleting the person's work, publishing, spending money, or a path the brief or `askFirst` puts off limits.
6. **One job per session.** A new ask that isn't this job gets its own session.
7. **Branches and draft PRs.** Never work on `main`. Merging is a person's call. PR text: Before / After / How (`templates/pr-body.md`).
8. **Reviews.** No AI score rounds as a gate. Visual work gets a `fresh-viewer` take-away compared with the Goal;
   then the person's eye and ear decide. OWN 2026-12-14 (3-5 judge rounds never matched what was approved)
9. **Corrections become checks.** Every correction is logged; the weekly `rules-from-notes` pass turns repeats into a
   check (script, test, hook) first and a one-line rule second.
10. **Research ends with "Kit ideas".** Findings that hold beyond one repo are listed for the person to pass on to
   whoever keeps the shared kit.
11. **Say the vision.** New work (not a question, not small, not "quick:") gets a vision pass first: pstack `sharpen`
    and `reframe` turn it into a "Vision →" section at the top of the brief, the prompt a top professional would hand
    over (look, behaviour, references, what top work includes); edits wait until the brief has it, and new work
    added mid-job gets its own short pass. pstack skills then run by situation, never by slash
    command: `pstack-routing.md`. Non-code work uses the repo's playbooks and `blender-look`, not poteto-mode.
    (`prompt-router`) KIT 2026-12-17. The installer also turns on context7 and Matt Pocock's skills in every repo.
12. **Model.** Opus at high effort; lookups and bulk edits go to a lighter subagent, never by asking the person to switch.
    Which model fits which job, and how to brief visual work: `guides/models.md`.
