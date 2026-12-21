# Kit index: what fits which repo

The `new-repo` skill reads this first. A repo gets the **core** always, then only the rows whose signals match.
Signals come from the folder first, then the person's first message. A row with no matching signal is left out, and the
setup report says so in one line.

## Core (every repo)

| Piece | From | Notes |
|---|---|---|
| `CLAUDE.md` | `templates/CLAUDE.md` | Under 40 lines. Real commands only. Ends with the kit stamp line. |
| `docs/taste.md` | `templates/taste.md` | Only the taste rules that touch this repo, plus a place for the person's corrections. |
| `.claude/workflow.json` | `templates/workflow.json` | Checks and judge steps the done gate lists. Add `askFirst` only for real shared or locked paths. |
| `.gitignore` | the starter | Only when missing. Always make sure it has `.claude/state/` (briefs and handoffs stay out of git), even in an existing repo. OWN 2026-12-16 (setup test) |

Global rules (`taste.md`, `workflow.md` in this kit) are already loaded in every session through the user-level setup. Never copy them into a repo; point to them.

## Kinds

| Kind | Signals (any) | Adds |
|---|---|---|
| Static web page or site | `index.html` at root with no bundler; "site", "page", "GitHub Pages"; a `build.mjs` | `starters/web-static.md` |
| Web app (Vite/React/TS) | `vite` or `react` in package.json; "app", "web game", "tool" with a bundler | `starters/web-vite.md` |
| Unity game | `ProjectSettings/ProjectVersion.txt`, `Assets/`, `Packages/manifest.json` with `com.unity` | `starters/unity.md` |
| Chrome extension | `wxt.config.ts`, a `manifest.json` with `manifest_version` | `starters/chrome-wxt.md` |
| Remotion video | `remotion` in package.json | `starters/remotion.md` |
| Blender scene or video | `import bpy` in a `.py`, `.blend` files, "Blender", "3D render", "loop video" with 3D | `starters/blender.md` + `guides/blender.md` |
| Python tool | `pyproject.toml` or `*.py` without `bpy` | `starters/python-uv.md` |

A repo can match more than one kind (for example Remotion inside a web app). Add each matching starter.

## Guides (only when the signal is there)

| Guide | Signal | What the repo gets |
|---|---|---|
| `guides/look.md` | anything a person looks at: a UI, a site, a game, a video | Two lines in `docs/taste.md` pointing to it, plus the repo's look references once the person gives them |
| `guides/video.md` | the repo makes videos or clips for posting | A pointer in CLAUDE.md to `guides/video.md` and its checks in the Definition of done |
| `guides/animation.md` | an animated short, episode or series; "cartoon", "toon"; a "story video" with characters | A pointer in CLAUDE.md to it, next to `guides/video.md` |
| `guides/blender.md` | Blender kind above | The `blender-look` skill named in CLAUDE.md, and a `LOOK-PROFILE.md` if the repo has a fixed look |
| `guides/multiplayer.md` | netcode, "co-op", "online", "multiplayer", Netcode for GameObjects / Mirror / FishNet in packages | Its check list goes into the Definition of done |
| `guides/models.md` | none: it is about how we work, not about a repo | Nothing; `workflow.md` 12 points to it |

## Folder notes

Only for a folder that many things depend on (a shared engine), or that holds the person's locked decisions (a style file,
approved timing). A new repo usually has none. Template: `templates/folder-note.md`.

## Left for the person (never done by the setup)

Repo settings (Pages source, branch rules, secrets), making a repo public, adding it to the Claude GitHub app,
installing anything on their PC, merging. The setup report lists the ones this repo needs.
