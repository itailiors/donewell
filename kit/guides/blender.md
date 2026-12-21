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

## If it moves
Look at consecutive frames around each action (`animation.md` 6) and measure every frame of it, on the final pose in
world space. Failing either is a fail. OTHERS 2026-12-21 (one production's notes, model not named), folder
https://github.com/aaddrick/scripting-blender-scenes/tree/9c057dc0/skills/scripting-blender-scenes
- **One script measures all four:** `motion_check.py` in the `blender-look` skill's `scripts/` folder. It renders nothing.
  `blender -b scene.blend --python-exit-code 2 -P "$HOME/.claude/skills/blender-look/scripts/motion_check.py" -- --feet foot.L foot.R --loop`
  Exit 0 = pass, 1 = a check failed, 2 = not measured, which is never a pass. Read the standing frames it prints: they are
  a guess unless you name them. Run it per shot; its help lists the rest (tables and stairs, in-place walks, game clips).
  OWN 2026-12-21 (`test/motion-check.test.mjs` in the kit repo: slide 3 cm, float 3 cm, sunk 2 cm, spike 40 degrees and
  loop jump 5 degrees each fail at that size; the clean walk passes)
- **Foot slide:** how far a planted foot drifts sideways, and on how many of its contact frames. Same folder, `animation.md`.
- **Ground gap:** the distance from foot to ground on every contact frame, plus = floating, minus = sunk. The lowest
  vertex alone proves nothing. Set the limit by size: 1 cm on their giant, millimetres on a prop. Same file.
- **Rotation spikes:** each bone's change from one frame to the next. An arm asked to reach past its length could jump
  over 50 degrees in one frame. OTHERS 2026-12-06 (Claude, versions not named) https://note.com/mon38/n/n3f5eef65f7f7?hl=en
- **Loop seam:** the pose at frame N matches frame 0, and the speed carries through. Start at 0.5 degrees and 1 mm;
  render frames 0 to N-1 so the first frame doesn't show twice. OTHERS 2026-12-21
  https://github.com/EL4CTEO/blender-skills/blob/164b01d0/skills/blender-animation/scripts/loop_check.py and (N-1)
  https://nervegna.substack.com/p/how-to-build-a-motion-design-studio
- **Prove the check can fail.** In a scratch copy, plant a defect of known size (sink a foot 3 cm) and see the check
  report that size. "Nothing measured" is not a pass. Same folder, `trusting-checks.md`.
- **Knees flip near full stretch.** An IK leg with no pole target and almost straight bent backwards for one frame (48
  degrees). Keep the hips low enough or add a pole. OWN 2026-12-21 (our own test walk; the script caught it)
- **Weight is timing, not a bigger move:** a slow start, top speed just before contact, a stop within 1-2 frames, one
  small rebound that dies out. Default eased keys look mushy. Same folder, `animation.md` 7.
- **Bigger things move slower,** roughly by the square root of their size; the same timing makes a giant look like a toy.
  Make it read with a low, close camera, not with more movement. Same file, 3 and 4.
- **Swings:** the tip rises steadily to its furthest-back point, the body leads the arm, each joint peaks a couple of
  frames after its parent. Same file, 5.
- **After a retarget or retime, plant the feet again** and rerun the script. Same file, 15.
- **If no pose satisfies every limit, stop** and say what design change would. Same file, 9.
- **`action.fcurves` is gone.** Use `anim_utils.action_get_channelbag_for_slot(action, slot).fcurves` (from
  `bpy_extras`). OWN 2026-12-21 (probe on Blender 5.2.2: the old attribute is missing, this route reads the keys)
