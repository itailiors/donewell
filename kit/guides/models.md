# Models guide: who does which job, and how to brief visual work

Written on the launch day of Opus 5.6 and Sonnet 5.6. Each finding names its model; a 5.5 finding is not proof for 5.6.
All links read 2026-12-21. Launch = https://www.anthropic.com/claude-opus-5-6-and-sonnet-5-6

## Who does what
- **Opus 5.6 designs and builds visuals:** 3D scenes, motion, front end, video made by code. Anthropic's visual claims
  at launch are mostly about Opus 5.6, measured against Opus 5.5. BenchCAD 2.1 with tools: Opus 5.6 91.4%, Sonnet 5.6
  82.0%. OTHERS launch
- **Sonnet 5.6 checks a built screen against its design** and does edits that are already fully specified. It fixed
  34% more design bugs than Sonnet 5.5, some of two pixels. OTHERS launch. Give it the design and the running screen.
- **Ask Sonnet 5.6 for a full report:** every change, failure, assumption and thing it didn't test. It can leave
  details out and make changes nobody asked for. OTHERS
  https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-sonnet-5-6
- **Lookups and listing go to a lighter model.** `workflow.md` 12

## From a loose ask to a visual brief
- **Numbers instead of adjectives:** sizes, seconds, frames, hex colours, easing. "Premium" says nothing; the material
  does. OTHERS (Opus 5.5, one author's account) https://nervegna.substack.com/p/how-to-build-a-motion-design-studio
- **Real references,** each with what to take from it: palette, type, grain, shot length, never its subject. OTHERS
  (Opus 5.5, one author's account)
  https://dev.to/arqamwd/how-i-make-motion-videos-with-claude-opus-55-the-full-setup-prompts-and-numbers-2g09
- **Name the defaults to avoid.** "Avoid a generic AI look" mostly swaps one default for another. Opus 5.5's own
  defaults: cream background, italic accent words, 01/02/03 labels, monospace labels, pill buttons. See which ones the
  first result used and add them to the list. OTHERS (Opus 5.5)
  https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-opus-5-5
- **Ask for polish.** Opus 5.6 keeps visuals simple unless asked. The line "Make visuals look better." in the request
  improved most of them, for about 15-40% more output tokens and a much longer wait. Use it on the piece that has to
  shine, not on drafts. Tested by Anthropic for API apps; we haven't tried it in Claude Code. OTHERS
  https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-opus-5-6
- **Stills and a contact sheet before the full render.** OTHERS (Opus 5.5, the dev.to page above)

## Effort
- Our default stays Opus at high. `workflow.md` 12
- Anthropic says to start both 5.6 models at medium. For Opus 5.6 it adds: test several levels on your own tasks, since
  a level is not the same amount of thinking as on 5.5. Sonnet 5.6 checks its work less at lower levels; try max last.
  OTHERS (the two 5.6 guides above)

## Not known yet
- No independent hands-on test of either 5.6 model for Blender, video, Unity or web UI was found on launch day.
- The Anthropic pages read here don't say Sonnet 5.6 beats Opus 5.6 at visuals, and don't compare them on design work.
- When one of our jobs tests any of this, replace the line with an OWN one.

## Plugins looked at (2026-12-21)
None is installed. The first two were scanned (`skill-scanner`, a search for hidden characters, and a read of what we
used); the rest weren't. Before any install: read it all, pin the commit, scan it.
- `aaddrick/scripting-blender-scenes` (MIT, 9c057dc0): scan clean, text only. Its motion rules are in `blender.md`, and
  its "prove the check can fail" rule shaped our `motion_check.py`. No install needed.
- `EL4CTEO/blender-skills` (MIT, 164b01d0): scan clean; its 6 hits were false (five the word "Curl" in hair code, one a
  syntax check). We adapted its loop check into `motion_check.py`, licence beside it. Left out: `rig_check.py` (weights and
  bone names for game export, a different job) and the rest, which overlaps `blender-look`. No install needed.
- `remotion-dev/skills` (no licence file, 2d814248): worth a scan, only inside Remotion repos.
- `hatayama/unity-cli-loop` (MIT, 2ef564b4): records frame bursts in Play Mode; try on a branch after a review.
- `LottieFiles/motion-design-skill` (MIT, d77a9fc8): optional timing numbers for UI motion.
- `Unity-Technologies/unity-agent-plugin` (c2eab5cf): skip; it brings a session hook and overlaps the Unity CLI skills.
