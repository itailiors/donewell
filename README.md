# DoneWell

**Claude Code that doesn't say "done" until it has checked.**

![DoneWell on a test repo: it asks for a brief, blocks an edit until the brief exists, and holds back "Done!" until the reply says what was checked](assets/demo.gif)

*Real output from the plugin's hooks on a test repo, with sample messages.*

I use Claude Code every day on real projects: games, web apps, videos. It's fast. It's also happy to tell you "Done!"
when nothing was run, to rebuild something you didn't ask it to touch, and to lose the thread halfway through a long
session.

DoneWell is a small set of hooks, skills and rules that fixes those habits. It doesn't take the wheel from you. You
still talk loosely and decide what gets built. It just makes Claude work the way a careful senior developer would:
plan in a few lines, stay inside the lines you drew, and show proof before calling anything finished.

Hack on it. Everything is plain JavaScript and Markdown.

Not made by or affiliated with Anthropic. MIT licensed.

## Installation (2-minute setup)

### 1. Install the plugin

**In Claude Code:**

```
/plugin install donewell --marketplace itailiors/donewell
```

**In a terminal:**

```
claude plugin install donewell --marketplace itailiors/donewell
```

**On Claude Code older than 2.1.292**, add the marketplace first:

```
claude plugin marketplace add itailiors/donewell
claude plugin install donewell@donewell
```

Update later with `claude plugin update donewell@donewell`.

### 2. Optional: the full setup

DoneWell works with any model. It works best on Opus at high effort: type `/model`, pick Opus, and set effort to high where
your version offers it. That uses your plan's limits faster than the default.

Want that set for you, plus three helper plugins (pstack, context7 and Matt Pocock's skills)? Use the
[installer](#the-installer) instead. If you end up with both, the installer's copy runs and the plugin stays quiet.

### 3. Ready to go

Start a new session in a repo's own folder and talk the way you normally would. The hooks call you by the first word
of your git user name. Need Node.js 22 or newer, and git.

> **Tip:** start a message with `quick:` to skip the brief for a small fix. A tiny, clear change ("make the button
> blue") skips it by itself.

## Why DoneWell exists

### #1: It Says "Done" When It Isn't

You ask for a fix. Claude edits three files and tells you it's done. It never ran the tests, never opened the page,
never listened to the audio. You find out an hour later.

**The fix:** a reply that changed files can't end without a `Checked:` line (what it ran, rendered or looked at, with
results) and a `Not checked:` line (what you should try yourself). Every job also gets a one-line **Done =** test, and
Claude has to say whether it met it on the files it's actually handing over. A `Stop` hook enforces this, so it holds
even when the rules slip out of context.

And it doesn't take Claude's word for it. The hook reads the session itself: if code changed, a test, build or run of
the program has to show up after the last change, and pass. If the last run failed, the reply has to say so. A docs-only
change, or a reply that says `Done = not run:` with a reason, is let through.

### #2: It Builds The Wrong Thing

You describe something in passing. Claude takes the first reading and runs with it for twenty minutes.

**The fix:** loose talk becomes a short brief first: the goal in your words, what "done" means, how it will check, what
it's leaving out, and the choices it made for you. Edits are blocked until that brief exists. It shows you the brief
in a few lines and starts straight away, so you can stop it if it's off, without having to say "go" every time. New
work also gets a vision pass that rewrites your idea as the prompt a top professional would hand over.

### #3: It Touches Things You Didn't Ask About

You wanted the menu fixed. It also "tidied up" the engine everything else depends on.

**The fix:** anything the brief marks "not in this round", and any path a repo lists as ask-first, is blocked until
you say yes. Claude asks in one line and keeps working on the rest.

### #4: Long Sessions Turn To Mush

Past a certain size, sessions get compacted, rules fall out, and the work drifts.

**The fix:** around 150k tokens of context, Claude finishes its step and writes a handoff for the job, then tells you
to `/clear`. The next session picks up that job's handoff on the same branch, so two jobs in one folder never take
over each other's work. After a compaction, it re-reads the brief before the next edit.

### #5: It Makes The Same Mistake Twice

You correct it, it apologises, and next week it does it again.

**The fix:** a correction is logged and turned into a check (a script, a test or a hook) where it can be, and a
one-line rule where it can't. Run the `rules-from-notes` skill once a week to sweep up repeats.

### Summary

DoneWell doesn't add a process for you to follow. It adds four hooks that hold Claude to one: brief, stay in bounds,
check, hand off. You keep talking the way you think.

## Prompts to paste

You can just talk. These save typing; change the parts in [brackets].

- **Improve any repo:** `Look over this repo with fresh eyes. List the 3 changes that would help most with a score out
  of 10 for where it is now, then do the top one on a branch, check it works, and open a draft PR.`
- **Fix a bug:** `[What goes wrong and how to make it happen]. Find the cause before changing anything, add a test that
  fails because of it, fix it, and show the test passing.`
- **Start a project:** `Set up this folder as a new [web game / Unity game / Chrome extension] with the new-repo skill.
  Before any look work, show me 2-3 directions from real references and let me pick.`
- **Make it look less generic:** `This looks generic. Follow the look guide: 2-3 directions from real references, side
  by side. Apply my pick, then get a fresh-viewer take before calling it done.`
- **Pick up where you left off:** `Read the newest handoff for this job and carry on from its next step. Tell me in
  two lines where it stands first.`

## Reference

### Hooks

These run on their own. You never type them.

- **Brief gate** (`UserPromptSubmit`, `PreToolUse`): turns loose talk into a brief and blocks edits until it exists,
  plus ask-first paths.
- **Done gate** (`Stop`): no "done" without `Checked:`, `Not checked:` and the Done = result, and for code, a real
  test, build or run after the last change that passed. Writes the handoff near the context limit.
- **Session brief** (`SessionStart`): picks up this branch's handoff, re-anchors after compaction, and offers repo
  setup where there's no `CLAUDE.md`.
- **Rules** (`SessionStart`, plugin only): hands Claude the standing rules in
  [CLAUDE.global.md](CLAUDE.global.md) at the start of each session.

### Skills

- **[new-repo](skills/new-repo/SKILL.md):** sets up a repo with a short `CLAUDE.md`, taste rules and checks, adding
  only the starters and guides that fit it.
- **[repo-check](skills/repo-check/SKILL.md):** scores each of your repos out of 10 and names the one fix that helps
  most. Report only.
- **[rules-from-notes](skills/rules-from-notes/SKILL.md):** turns repeated corrections into checks first and rules
  second.
- **[blender-look](skills/blender-look/SKILL.md):** defaults that make Blender scenes look finished: real materials,
  framing, light in layers.

### Agent

- **[fresh-viewer](agents/fresh-viewer.md):** looks at screenshots or video frames the way a first-time viewer would,
  with no context from your session.

### Kit

- **[Taste](kit/taste.md) and [workflow](kit/workflow.md):** the rules behind the hooks, including the 8 out of 10
  bar and never changing a test to raise a score.
- **Guides:** [look](kit/guides/look.md), [video](kit/guides/video.md), [animation](kit/guides/animation.md),
  [Blender](kit/guides/blender.md), [multiplayer](kit/guides/multiplayer.md),
  [models](kit/guides/models.md).
- **Starters:** [static site](kit/starters/web-static.md), [Vite](kit/starters/web-vite.md),
  [Unity](kit/starters/unity.md), [Chrome extension](kit/starters/chrome-wxt.md),
  [Remotion](kit/starters/remotion.md), [Blender](kit/starters/blender.md), [Python](kit/starters/python-uv.md).

## The installer

The backup way in, and the one to use for the full setup. It sets Opus at high effort, turns on pstack, context7 and
Matt Pocock's skills, and writes the rules into your own `~/.claude/CLAUDE.md`. Tested on Windows and Linux.

```
cd ~/projects
git clone https://github.com/itailiors/donewell
cd donewell
node install.mjs --name YourFirstName --owners your-github-name
```

That first run changes nothing and lists what it would do. If it looks right, run the same line again with `--yes`.
It backs up `~/.claude/settings.json` first and keeps your own settings and notes. `--owners` lists the GitHub
accounts whose repos `repo-check` may run commands in.

Then start `claude` once, say yes to trusting the three plugin sources, and run `/pstack:setup-pstack`.

- **Your own notes:** add them to `~/.claude/CLAUDE.md` outside the block marked `donewell:start ... donewell:end`.
- **Update:** `git pull` in `donewell`, then run the install line again with `--yes`.
- **Undo:** the install line with `--yes --uninstall`. Restore `settings.json.bak-*` to undo the model, effort and
  plugins.

If a repo ships its own copy of these hooks in `.claude/hooks/`, that copy runs there and the global one steps aside.

## Ideas and problems

Found something that would help every repo, or something that broke? Open an issue with what happened and your Claude
Code version.

## Credits

The three helper plugins come from their own authors and aren't part of this repo:
[pstack](https://github.com/cursor/plugins), [context7](https://github.com/anthropics/claude-plugins-official) and
[Matt Pocock's skills](https://github.com/mattpocock/skills).

## License

MIT. See [LICENSE](LICENSE).
