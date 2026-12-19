# Blender guide

- Before writing or changing any Blender model, scene or render, load the `blender-look` skill (installed by
  DoneWell) and use its defaults: what it is made of, the place framed, light in layers, real materials,
  dressing, a render looked at. They are defaults, not forced rules: a project's own style file wins where it
  speaks. KIT 2026-12-16 (defaults beat plain builds in 3 of 3 tests, forced rules lost)
- A project with a fixed look keeps its style file (`LOOK-PROFILE.md`, `STYLE.md` or a storyboard) next to its
  scripts and builds inside it.
- Blender runs headless from scripts (`blender -b -P script.py -- args`). Never save an open `.blend` by hand;
  anything in `build/` is rebuilt from the scripts. OWN
- Check: a draft render of the changed shots, a contact sheet looked at, and for loops the seam (last frame = first).
- Blender work is PC-only (no Blender in the cloud sessions). Say what couldn't be rendered.
