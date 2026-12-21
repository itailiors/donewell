# Starter: Blender scene or video

- Layout: `scripts/` (build, animate, render), `LOOK-PROFILE.md` (the fixed look), `build/` (generated, ignored),
  `renders/` (ignored, except chosen finals).
- `.gitignore`: `build/`, `renders/`, `*.blend1`, `__pycache__/`.
- Every scene is rebuilt from scripts: `blender -b -P scripts/build.py -- --out build/scene.blend`.
- Checks: a draft render of the changed shots at low samples, a contact sheet looked at, and if it moves
  `motion_check.py` (feet, floating, spikes, loop seam; `guides/blender.md`, "If it moves").
  For posting, `guides/video.md` checks. Blender runs on the PC only; the cloud lists renders under "Not checked".
- Load the `blender-look` skill before modeling (`guides/blender.md`).
