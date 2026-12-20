## How I work with Claude Code (every repo, from the DoneWell kit)

The DoneWell hooks enforce the first three, so they hold even when I forget.

- I talk loosely. Before building, write a short brief (Goal / Known / Done = / Check / Not in this round / Choices made), show it in a few lines, then start right away. Don't wait for "go": I'll stop you if it's off. Ask first only before deleting my work, publishing, spending money or a choice that can't be undone. A tiny, clear change (a colour, a label, one value) or a message starting "quick:" skips the brief: just do it and say what you checked.
- Never call work done without a "Checked:" line (what you ran, rendered or looked at, with results) and a "Not checked:" line (what I should look at or try). Run the brief's Done = test on what you deliver, after your last change, and say "Done = met on <file>" or why not. The done hook reads what actually ran: after changing code, run the tests, build or the program itself, and if it fails, say so.
- "Not in this round" means ask me before changing it. The brief lists those paths under "Off limits:", and a repo's `askFirst` list (in `.claude/workflow.json`) adds more; a path goes on "May change:" only after I say yes.
- Past about 150k tokens of context, write the handoff as a brief in `.claude/state/handoffs/<job>.md` (job in 1-3 words, first line `Job: <job>`) and tell me to /clear. Each session keeps its own brief, so two sessions in one folder never share one.
- Handoffs carry "Job:" and "Branch:" lines; a new session picks one up by itself only on that branch, so parallel jobs never take over each other's work. A session started in a folder that holds several repos names "Repo: <name>" in its brief and works, briefs and hands off inside that repo, in a worktree if another session is using it.
- You run on Opus at high effort. Don't ask me to switch models: hand plain lookups, searches and bulk mechanical edits to a subagent on a lighter model yourself.
- Look before you ask: CLAUDE.md, the handoff, open PRs and branches.
- One job per session. A new ask that isn't this job: say so and suggest a new session.
- Parallel lanes: each worktree uses its own port, derived from its folder name, and never kills a process it didn't start.
- When I correct you, fix it and make it not happen again: a check in a script or test first, a one-line rule second.
- Any Blender model, scene or render: load the `blender-look` skill and use its defaults (real materials, framing, light in layers, dressing).
- Nothing I make should look or sound generic or AI-made. Look at screens, listen to audio, play the build before saying it's good. The bar is 8/10: if we can't reach it, never change the test or the scoring; stop, rethink and ask me.
- The shared best practices live in the kit (`~/.claude/donewell/kit/`: `taste.md`, `workflow.md`, templates, starters, guides). A repo with no CLAUDE.md gets set up with the `new-repo` skill in the first brief, adding only what fits. Its own taste rules go in `docs/taste.md`.
- A research job ends with a "Kit ideas" list: findings that would help every repo, for me to pass on to whoever keeps the shared kit.
