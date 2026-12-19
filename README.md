# DoneWell

**A Claude Code setup that won't say "done" until it has checked its work.**

Claude Code is fast, but it often says "Done!" when it isn't. DoneWell adds four small hooks so it works the way a
careful senior developer would:

- **Brief first.** Talk loosely. Claude turns it into a short brief (the goal, what "done" means, how it will check)
  and starts. It can't edit files until that brief exists.
- **Proof before "done".** A reply that changed files can't end without a `Checked:` line (what it ran, rendered or
  looked at) and a `Not checked:` line (what you should try yourself).
- **Off limits stays off limits.** Paths you mark "ask first" are blocked until you say yes.
- **Handoffs instead of a muddle.** Around 150k tokens of context, Claude writes a handoff for the job, and the next
  session picks it up on the same branch.
- **Corrections become checks.** When you correct it, it fixes the problem and adds a test or a one-line rule so it
  doesn't happen again.

It also comes with a small kit: taste rules against generic, AI-looking output, repo templates, starters (static site,
Vite, Unity, Chrome extension, Remotion, Blender, Python) and skills that set up and score your repos.

Works as a Claude Code plugin, or through an installer script. Not made by or affiliated with Anthropic. MIT licensed.

<!-- Demo GIF to add: a loose ask, the brief appearing, an off-limits edit stopped, the reply ending in Checked: and Not checked: -->

## What you need

- **Claude Code**, installed and signed in with **your own Claude plan**. The installer switches Claude Code to Opus at
  high effort, which uses your plan's limits faster than the default. If your plan doesn't offer Opus, Claude Code uses
  its default model and everything else still works.
- **Git** and **Node.js 22 LTS** (or newer): `git --version` and `node --version`.
- Your **git name** set: `git config --global user.name "Your Name"`.

## Install as a plugin (about 2 minutes)

In Claude Code:

```
/plugin install donewell --marketplace itailiors/donewell
```

Or in a terminal:

```
claude plugin install donewell --marketplace itailiors/donewell
```

On a Claude Code version older than 2.1.292, add the marketplace first, then install:

```
claude plugin marketplace add itailiors/donewell
claude plugin install donewell@donewell
```

Start a new session and it's on. The hooks call you by the first word of your git user name.

The plugin doesn't change your settings. For the full setup, type `/model` and pick Opus, and set effort to high. The
installer below does that for you and also turns on three helper plugins (pstack, context7 and Matt Pocock's skills).

## Or install with the installer (about 10 minutes)

The installer sets Opus at high effort, turns on the three helper plugins and writes the rules into your own
`~/.claude/CLAUDE.md`. If you have both, the installer's copy runs and the plugin stays quiet. The plugin is tested on
Linux, the installer on Windows and Linux.

In PowerShell on Windows, or a terminal on macOS or Linux:

1. Clone it next to your other projects:
   ```
   cd ~/projects
   git clone https://github.com/itailiors/donewell
   cd donewell
   ```
2. See what it would change (nothing is written yet):
   ```
   node install.mjs --name YourFirstName --owners your-github-name
   ```
   `--name` is what the hooks call you. `--owners` lists the GitHub accounts whose repos the `repo-check` skill may run
   commands in. If you also work in a team account's repos, add it: `--owners your-github-name,your-team`.
3. If the list looks right, run the same line again with `--yes` at the end. It backs up `~/.claude/settings.json`
   first, and keeps your own settings and your own notes in `~/.claude/CLAUDE.md`.
4. Start `claude` once. It asks you to trust three plugin sources (pstack, context7 and Matt Pocock's skills): say yes.
   Then run `/pstack:setup-pstack` once and start a new session.

## Start working

```
cd ~/projects/your-repo
claude
```

Start each session in the repo's own folder. One job per session. The global hooks from this kit run there, and a repo
with no `CLAUDE.md` gets set up with the `new-repo` skill on first use.

## Repos that ship their own copy

If a repo ships its own copy of these hooks in `.claude/hooks/`, that copy runs there and the global one steps aside.

## Prompts to paste

Start Claude in the repo's own folder, paste one of these, and change the parts in [brackets]. You can also just talk
loosely: Claude turns it into a short brief and starts. These only save you typing.

**A. Improve any repo**
```
Look over this repo with fresh eyes and make it better. First list the 3 changes that would help most (what's broken,
slow, confusing or looks generic), with a score out of 10 for where it is now. Then do the top one on a branch, check
it really works, and open a draft PR. If CLAUDE.md is missing, set the repo up with the new-repo skill first.
```

**B. Improve a Blender scene or render**
```
Use the blender-look skill. Make [the scene or object, e.g. the stage with the guitar] look finished: real materials,
the place framed around it, light in layers, a few details that make it feel lived in. Keep this project's own style
file if it has one. Render a draft, look at it, fix what looks off, and show me the before and after.
```

**C. A shared team repo**
```
Read CLAUDE.md and my handoff in docs/handoff/. Then [the feature or bug, e.g. make the jump feel heavier].
Follow the repo's own rules and checks, work on a branch, and open a draft PR. Tell me what to try by hand.
```

**D. Start a new project**
```
Set up this folder as a new [kind, e.g. web game on GitHub Pages / Unity game / Chrome extension] with the new-repo
skill. Before any look work, show me 2-3 directions based on real references and let me pick.
```

**E. Fix a bug**
```
[What goes wrong, and how to make it happen]. Find the cause before changing anything, add a test that fails because
of it, fix it, and show the test passing. Draft PR.
```

**F. Make a site, app or game look better**
```
This looks generic. Follow the look guide: give me 2-3 directions from real references, side by side, and let me
pick. Then apply the pick, and get a fresh-viewer take before calling it done.
```

**G. A short video (Remotion or Blender)**
```
Make a [length]-second video about [subject] for [where it goes]. Follow the video guide. Show me a contact sheet of
the draft before the final render.
```

**H. Fresh eyes on a screen or video**
```
Use the fresh-viewer agent on [the screenshot, frames or contact sheet]. Give it only the images, not our goal, and
tell me what a first-time viewer would notice.
```

**I. Pick up where I left off**
```
Read the newest handoff for this job and carry on from its next step. Tell me in two lines where it stands first.
```

**J. Check all my repos** (report only, changes nothing)
```
Run the repo-check skill and give me each repo's score out of 10 and the one fix that would help most.
```

**K. Weekly: stop repeating the same mistakes**
```
Run the rules-from-notes skill for this repo.
```

**L. A loose idea you can't put into words yet**
```
[your idea, as messy as you like]
```
No slash command: the vision pass turns it into a sharp prompt at the top of the brief by itself.

## What the hooks do

| You'll notice | What happens |
|---|---|
| You talk loosely | Claude writes a short brief (Goal, Done =, Check, what's left out), shows it, and starts. Tiny clear changes, or a message starting `quick:`, skip it. |
| You describe something new | A vision pass runs first (pstack `sharpen` and `reframe`): the brief opens with "Vision →", your idea rewritten as the prompt a top professional would hand over. pstack skills then run when their situation comes up; you never type one. |
| Claude tries to edit before briefing | The edit is blocked until the brief exists. Paths marked "ask first" need your yes. |
| Claude says it's done | It must add "Checked:" (what it ran or looked at) and "Not checked:" (what you should try), and run the brief's Done = test. |
| The session gets long (~150k tokens) | Claude writes a handoff and tells you to `/clear`; the next session picks it up on the same branch. |
| You correct Claude | It's logged, and Claude turns it into a check or a one-line rule. The weekly `rules-from-notes` skill sweeps up repeats. |

Skills you get: `new-repo`, `repo-check`, `rules-from-notes`, `blender-look`, plus the `fresh-viewer` agent for a
first-time-viewer look at screens and videos. Plugins you get in every repo: pstack (run by situation, see
`~/.claude/donewell/kit/pstack-routing.md`), context7 (current library docs) and Matt Pocock's skills.

## Your own notes

Add your own rules (your experience, how you like answers) to `~/.claude/CLAUDE.md`. With the installer, keep them
**outside** the block marked `donewell:start ... donewell:end`: reinstalling replaces only that block and the kit folder.

## Updating and undoing

- Plugin: `claude plugin update donewell@donewell` to update, `claude plugin uninstall donewell@donewell` to remove.
- Installer, update: `git pull` in `donewell`, then run the install line again with `--yes`.
- Installer, undo: the install line with `--yes --uninstall`. Model, effort and plugins stay; restore `settings.json.bak-*` to undo
  those, or turn a plugin off in `/plugin`.

## Ideas and problems

Found something that would help every repo, or something that broke? Claude lists "Kit ideas" at the end of a research
job. Open an issue on this repo with them, or with what went wrong and your Claude Code version.

## Credits

The three plugins the installer turns on come from their own authors and sources, and aren't part of this repo:
[pstack](https://github.com/cursor/plugins), [context7](https://github.com/anthropics/claude-plugins-official) and
[Matt Pocock's skills](https://github.com/mattpocock/skills).

## License

MIT. See [LICENSE](LICENSE).
