"""Measure whether motion in a .blend is broken: feet sliding, bodies floating or sunk, joints spiking, a loop jumping.
It reads the final pose (constraints, drivers and skinning included) on every frame. It renders and saves nothing.

  blender -b scene.blend --python-exit-code 2 -P motion_check.py -- [options]

  --feet foot.L foot.R      bones or objects that should stand on the ground (a prop counts); needed for slide and gap
  --loop                    the last frame is a copy of the first (a clip rendered 1-48 has its copy at 49: --frames 1 49)
  --frames 1 49             default: the scene's range
  --object RIG Ball         only these objects; default: everything in the scene (cameras: loop only)
  --ignore Wheel RIG:prop   not a spike: names starting with this (things that really spin that fast)
  --ground 0                floor height, or --support Floor Stairs to measure against real meshes
  --contacts foot.L=1-12,25-36   planted frames, when the guessed ones it prints are wrong
  --ground-speed 0 1.4      in-place walk: how fast the floor would move under it, in units per second (X Y)
  --root RIG:hips           walk that travels: leave this bone's or object's X/Y travel out of the loop check
  --action Walk             play this action on the --object first, over its own frames
  --json out.json           the numbers as a file

Run it per shot: a cut looks like a spike. Lengths are in Blender units, read as metres.
Exit code: 0 pass, 1 a check failed, 2 something asked for could not be measured (never a pass).
Not covered: jumps in position away from the loop seam, clashes, shape keys, cloth, particles, materials, and whether the motion looks good. Look at frames too.

The loop seam test is adapted from loop_check.py in EL4CTEO/blender-skills (commit 164b01d0). The contact and "prove the
check can fail" rules come from aaddrick/scripting-blender-scenes (commit 9c057dc0). Licences: THIRD-PARTY.md beside this.
"""
import argparse
import json
import math
import sys
import traceback

import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

TYPES = {"MESH", "ARMATURE", "EMPTY", "CURVE", "FONT", "CAMERA"}


class Unmeasured(Exception):
    pass


def angle(a, b):
    """Degrees between two rotations. q and -q are the same rotation; atan2 stays exact for tiny angles."""
    q = a.rotation_difference(b)
    return math.degrees(2 * math.atan2(Vector((q.x, q.y, q.z)).length, abs(q.w)))


def find(name, objects):
    """'RIG:bone', an object, or a bone name that only one rig has -> (object, bone name or None)."""
    if name in bpy.data.objects:
        return bpy.data.objects[name], None
    rig, _, bone = name.partition(":")
    rigs = [o for o in objects if o.type == "ARMATURE" and (not bone or o.name == rig)]
    hits = [o for o in rigs if (bone or name) in o.pose.bones]
    if len(hits) != 1:
        raise Unmeasured(f"'{name}' matches {len(hits)} bones and no object" + (" (write RIG:bone)" if hits else ""))
    return hits[0], bone or name


# ---- reading the scene -------------------------------------------------------------------------------------------
def read_pose(objects, dg):
    """name -> (rotation relative to the parent, world position). Relative, so a bad joint doesn't blame its children."""
    out = {}

    def add(key, local, world):
        _, rot, scale = local.decompose()
        if min(abs(s) for s in scale) > 1e-5:  # scaled to nothing = hidden, it has no rotation
            out[key] = (rot, world.translation.copy())

    for ob in objects:
        ev = ob.evaluated_get(dg)
        parent = Matrix()
        if ob.parent:
            pe = ob.parent.evaluated_get(dg)
            parent = pe.matrix_world.copy()
            if ob.parent_type == "BONE" and ob.parent_bone in pe.pose.bones:
                parent = parent @ pe.pose.bones[ob.parent_bone].matrix
        flat = abs(parent.determinant()) < 1e-12
        add(ob.name, ev.matrix_world if flat else parent.inverted() @ ev.matrix_world, ev.matrix_world)
        for pb in ev.pose.bones if ob.type == "ARMATURE" else ():
            flat = pb.parent is None or abs(pb.parent.matrix.determinant()) < 1e-12
            add(f"{ob.name}:{pb.name}", pb.matrix if flat else pb.parent.matrix.inverted() @ pb.matrix,
                ev.matrix_world @ pb.matrix)
    return out


class Foot:
    """The real mesh points of a foot: the skin a bone moves most, meshes parented to it, or an object and its children."""

    def __init__(self, name, objects):
        self.name, self.points, self.index = name, [], {}
        ob, bone = find(name, objects)
        self.key = f"{ob.name}:{bone}" if bone else ob.name
        if bone:
            pb = ob.pose.bones[bone]
            self.bones = {bone, *(c.name for c in pb.children_recursive)}
            self.keys = {f"{ob.name}:{b}" for b in self.bones}
            meshes = [m for m in bpy.context.view_layer.objects if m.type == "MESH"]
            self.solid = [m for m in meshes if m.parent == ob and m.parent_type == "BONE" and m.parent_bone in self.bones]
            self.skin = [m for m in meshes if m not in self.solid
                         and any(d.type == "ARMATURE" and d.object == ob for d in m.modifiers)]
        else:
            self.solid, self.skin = [m for m in (ob, *ob.children_recursive) if m.type == "MESH"], []
            self.keys = {ob.name}

    def read(self, dg):
        parts = []
        for ob in self.solid + self.skin:
            ev = ob.evaluated_get(dg)
            me = ev.to_mesh(preserve_all_data_layers=True, depsgraph=dg)
            n = len(me.vertices)
            if ob not in self.index:
                keep = range(n)
                if ob in self.skin:
                    groups = {g.index for g in ob.vertex_groups if g.name in self.bones}
                    keep = [v.index for v in me.vertices if sum(g.weight for g in v.groups if g.group in groups) >= 0.5]
                self.index[ob] = (n, np.array(keep, int))
            if self.index[ob][0] != n:
                raise Unmeasured(f"{ob.name} changes its number of vertices during the clip")
            co = np.empty(n * 3)
            me.vertices.foreach_get("co", co)
            m = np.array(ev.matrix_world)
            parts.append(co.reshape(-1, 3)[self.index[ob][1]] @ m[:3, :3].T + m[:3, 3])
            ev.to_mesh_clear()
        if not sum(map(len, parts)):
            raise Unmeasured(f"no mesh points belong to '{self.name}' (name the bone that moves the skin, on Rigify DEF-foot.L)")
        self.points.append(np.vstack(parts))


def heights(points, ground, supports, reach, dg):
    """Height of each point above the floor, or above the support mesh under it (nan = nothing under it)."""
    if not supports:
        return points[:, 2] - ground
    best = np.full(len(points), np.nan)
    for ob in supports:
        ev = ob.evaluated_get(dg)
        tree, inv = BVHTree.FromObject(ob, dg), ev.matrix_world.inverted()
        down = (inv.to_3x3() @ Vector((0, 0, -1))).normalized()
        for i, p in enumerate(points):  # start above the point, so one that has sunk in still finds the top
            hit = tree.ray_cast(inv @ Vector((p[0], p[1], p[2] + reach)), down)[0]
            if hit is not None:
                gap = p[2] - (ev.matrix_world @ hit).z
                best[i] = gap if np.isnan(best[i]) else min(best[i], gap)
    return best


# ---- the checks --------------------------------------------------------------------------------------------------
def runs(flags):
    """[False, True, True] -> [(1, 2)]: first and last index of every run of True."""
    out, start = [], None
    for i, on in enumerate([*flags, False]):
        if on and start is None:
            start = i
        elif not on and start is not None:
            out.append((start, i - 1))
            start = None
    return out


def lowest(high):
    """Height of the lowest point on each frame; inf where nothing is under the foot at all."""
    return np.where(np.isnan(high), np.inf, high).min(axis=1)


def planted(points, high, move, touch):
    """Guess when a foot stands: slow for this foot, and in the lower part of its own range. Its own range, not the
    floor, so a foot that floats still counts as standing."""
    low = lowest(high)
    centre = points.mean(axis=1)
    speed = np.linalg.norm(np.diff(centre, axis=0) - [*move, 0], axis=1)
    slowest = np.minimum(np.r_[speed[0], speed], np.r_[speed, speed[-1]])
    slow = slowest <= max(0.2 * speed.max(), touch)
    slow &= np.isfinite(low)
    if not slow.any():
        return []
    rest = low[slow].min()  # from the slow frames only: a swing that dips through the floor is not where it stands
    down = low <= rest + max(0.6 * (low[np.isfinite(low)].max() - rest), touch)
    out = []
    for a, b in runs(slow & down):
        level, usual = np.median(low[a:b + 1]), np.median(speed[a:b]) if b > a else 0.0

        def swinging(i, step):  # off its stand level, or a little off it and already fast; a skid at floor height stays in
            off = abs(low[i] - level)
            return off > touch or (off > touch / 10 and step > 2 * usual + touch)

        while a < b and swinging(a, speed[a]):  # still landing
            a += 1
        while b > a and swinging(b, speed[b - 1]):  # already lifting
            b -= 1
        if b > a:
            out.append((a, b))
    # Two frames at the clip's edge are one landing step, with nothing to compare it to.
    return [s for s in out if s[1] - s[0] > 1] or out


def check_foot(foot, high, frames, move, max_slide, max_gap, given):
    points, high, touch = np.stack(foot.points), np.stack(high), max_gap / 2
    low = lowest(high)
    if np.isinf(low).all():
        raise Unmeasured(f"'{foot.name}' never has the --support under it")
    spans = given or planted(points, high, move, touch)
    if not spans:
        raise Unmeasured(f"'{foot.name}' never stands still: name its frames with --contacts, or give --ground-speed")
    stood = np.concatenate([np.arange(a, b + 1) for a, b in spans])
    if np.isinf(low[stood]).any():
        raise Unmeasured(f"'{foot.name}' stands on frames with no --support under it")
    size = np.ptp(points[0][:, :2], axis=0)
    slide, slide_at, sliding, steps, flat = 0.0, None, 0, 0, 0.0
    for a, b in spans:
        path = [np.zeros(2)]
        for i in range(a, b + 1):
            on = high[i] <= low[i] + touch
            flat = max(flat, float((np.ptp(points[i][on][:, :2], axis=0) / np.maximum(size, 1e-9)).min()))
            if i == b:
                break
            both = on & (high[i + 1] <= low[i + 1] + touch)
            both = both if both.any() else on
            step = (points[i + 1] - points[i])[both][:, :2] - move
            step = step[np.linalg.norm(step, axis=1).argmin()]  # a rolling or turning foot has a still point; a sliding one has none
            path.append(path[-1] + step)
            steps += 1
            sliding += np.linalg.norm(step) > max_slide / 50
        path = np.array(path)
        spread = max(float(np.linalg.norm(path - p, axis=1).max()) for p in path)
        if slide_at is None or spread > slide:
            slide, slide_at = spread, [frames[a], frames[b]]
    seen = np.union1d(stood, np.flatnonzero(low < -max_gap))  # floating counts where it stands, sinking on every frame
    worst = seen[np.abs(low[seen]).argmax()]
    res = {"foot": foot.name, "contacts": [[frames[a], frames[b]] for a, b in spans], "guessed": not given,
           "contact_frames": len(stood), "slide": round(slide, 5), "slide_frames": slide_at,
           "sliding_steps": f"{sliding} of {steps}", "gap": round(float(low[worst]), 5) + 0.0, "gap_frame": frames[worst],
           "gap_frames": f"{int((np.abs(low[seen]) > max_gap).sum())} of {len(seen)}", "notes": []}
    if flat < 0.15:
        res["notes"].append("only touches with an edge or corner, never flat: right for tiptoe, wrong for a normal stand")
    if not given and len(stood) < 0.25 * len(frames):
        res["notes"].append("stands on few frames: check the guess, and give --ground-speed for an in-place walk")
    return res


def check_spikes(poses, frames, max_jump, max_step):
    """One-frame faults: a step far bigger than both its neighbours, a one-frame flick out and back, or a huge step."""
    found = []
    for key in dict.fromkeys(k for p in poses for k in p):  # also what is hidden on the first frame
        rots = [p[key][0] if key in p else None for p in poses]
        d = [angle(a, b) if a and b else 0.0 for a, b in zip(rots, rots[1:])]
        for i, step in enumerate(d):
            near = max(d[i - 1] if i else 0.0, d[i + 1] if i + 1 < len(d) else 0.0)
            back = min(step, d[i + 1]) - angle(rots[i], rots[i + 2]) if i + 2 < len(rots) and rots[i] and rots[i + 2] else 0
            if step - near > max_jump or back > max_jump or step > max_step:
                found.append({"joint": key, "frame": frames[i + 1], "deg": round(step, 2), "neighbours_deg": round(near, 2)})
    return sorted(found, key=lambda s: -s["deg"])


def turn(a, b):
    """Signed turn from a to b in degrees, as a vector, so a change of direction shows."""
    q = a.rotation_difference(b)
    if q.w < 0:
        q.negate()
    return Vector(q.to_exponential_map()) * (180 / math.pi)


def check_loop(poses, root, feet, tol_deg, tol_dist):
    """Pose at the seam (last = first) and speed through it. Adapted from EL4CTEO loop_check.py, MIT."""
    if len(poses) < 6:
        raise Unmeasured("a loop check needs at least 6 frames")

    first, last, jumps, hitches = poses[0], poses[-1], [], []

    def place(pose, key):
        at = pose[key][1].copy()
        if key in travels:
            at.xy -= pose[root][1].xy
        return at

    # What travels with the root (its body, and controls beside it) ends up as far along as the root; the set does not.
    travels = set()
    if root:
        trip = last[root][1].xy - first[root][1].xy
        travels = {k for k in first if k in last and (gone := last[k][1].xy - first[k][1].xy).length > (gone - trip).length}
    around = [poses[-3], poses[-2], last, first, poses[1], poses[2]]
    for key in {**first, **last}:
        if key not in first or key not in last:
            jumps.append({"joint": key, "deg": 0.0, "dist": 0.0, "note": "is hidden (scaled to nothing) on one side of the seam"})
            continue
        deg, dist = angle(first[key][0], last[key][0]), (place(last, key) - place(first, key)).length
        if deg > tol_deg or dist > tol_dist:
            jumps.append({"joint": key, "deg": round(deg, 3), "dist": round(dist, 5)})
        # a foot may land or lift right on the seam, which is a real stop
        if key in feet or not all(key in p for p in around):
            continue
        kinds = [("deg", tol_deg, [turn(a[key][0], b[key][0]) for a, b in zip(around, around[1:])])]
        if ":" not in key:
            kinds.append(("dist", tol_dist, [place(b, key) - place(a, key) for a, b in zip(around, around[1:])]))
        for unit, tol, v in kinds:
            v1, v2, _, v3, v4 = v  # the middle step is last -> first, the jump itself
            before, seam, after = v2 - v1, v3 - v2, v4 - v3
            kink = (seam - (before + after) / 2).length > tol and seam.length > max(before.length, after.length) + tol
            same_way = v1.dot(v2) > 0 and v2.dot(v3) > 0 and v3.dot(v4) > 0
            slow, fast = min(v2.length, v3.length), min(v1.length, v4.length)
            if kink:
                hitches.append({"joint": key, "size": round(seam.length, 4), "what": f"changes speed or direction by {seam.length:.4g} {unit} a frame"})
            elif same_way and fast - slow > tol and slow < 0.5 * fast:
                hitches.append({"joint": key, "size": round(fast - slow, 4), "what": f"slows from {fast:.4g} to {slow:.4g} {unit} a frame"})
    jumps.sort(key=lambda j: -j["deg"] - 100 * j["dist"])
    return jumps, sorted(hitches, key=lambda h: -h["size"])


# ---- running it --------------------------------------------------------------------------------------------------
def options(argv):
    p = argparse.ArgumentParser(prog="motion_check.py", description=__doc__, allow_abbrev=False,
                                formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--object", nargs="+")
    p.add_argument("--ignore", nargs="+", default=[])
    p.add_argument("--action")
    p.add_argument("--frames", type=int, nargs=2)
    p.add_argument("--step", type=int, default=1, help="2 for motion animated on twos")
    p.add_argument("--feet", nargs="+", default=[])
    p.add_argument("--contacts", nargs="+", default=[])
    p.add_argument("--ground", type=float, default=0.0)
    p.add_argument("--support", nargs="+", default=[])
    p.add_argument("--ground-speed", type=float, nargs=2, default=(0.0, 0.0))
    p.add_argument("--loop", action="store_true")
    p.add_argument("--root")
    p.add_argument("--max-slide", type=float, help="default: 0.5%% of the subject's height, at most 0.01")
    p.add_argument("--max-gap", type=float, help="same default")
    p.add_argument("--max-jump", type=float, default=15.0, help="degrees one step may stand out from its neighbours")
    p.add_argument("--max-step", type=float, default=45.0, help="degrees any joint may turn in one frame")
    p.add_argument("--loop-deg", type=float, default=0.5)
    p.add_argument("--loop-dist", type=float, default=0.001)
    p.add_argument("--json")
    return p.parse_args(argv)


def spans_of(text, frames):
    out = []
    for part in text.split(","):
        a, _, b = part.partition("-")
        inside = [i for i, f in enumerate(frames) if int(a) <= f <= int(b or a)]
        if len(inside) < 2:
            raise Unmeasured(f"--contacts {part} covers fewer than 2 measured frames")
        out.append((inside[0], inside[-1]))
    return out


def height_of(objects, dg):
    zs = [(o.evaluated_get(dg).matrix_world @ Vector(c)).z for o in objects if o.type == "MESH"
          for c in o.evaluated_get(dg).bound_box]
    return max(zs) - min(zs) if zs else 0.0


def measure(o):
    scene, layer = bpy.context.scene, bpy.context.view_layer
    missing = [n for n in [*(o.object or []), *o.support] if n not in bpy.data.objects]
    if missing:
        raise Unmeasured(f"no object called {', '.join(missing)}")
    objects = [bpy.data.objects[n] for n in o.object] if o.object else [x for x in layer.objects if x.type in TYPES]
    span = scene.frame_start, scene.frame_end
    if o.action:
        if not o.object or o.action not in bpy.data.actions:
            raise Unmeasured(f"--action {o.action} needs --object, and an action with that name in the file")
        data = objects[0].animation_data_create()
        data.action = bpy.data.actions[o.action]
        if data.action_slot is None:
            data.action_slot = next(iter(data.action_suitable_slots), None)
        if data.action_slot is None:
            raise Unmeasured(f"action {o.action} has no slot that fits {objects[0].name}")
        span = [round(f) for f in data.action.frame_range]
    first, last = o.frames or span
    frames = list(range(first, last + 1, max(1, o.step)))
    if len(frames) < 3:
        raise Unmeasured("fewer than 3 frames to measure")
    if o.loop and frames[-1] != last:
        raise Unmeasured("--step skips the last frame, so the loop can't be checked")

    feet = [Foot(n, objects) for n in dict.fromkeys(o.feet)]
    unknown = [c for c in o.contacts if c.partition("=")[0] not in o.feet]
    if unknown:
        raise Unmeasured(f"--contacts {unknown[0]} is not one of --feet")
    given = {c.partition("=")[0]: spans_of(c.partition("=")[2], frames) for c in o.contacts}
    supports = [bpy.data.objects[n] for n in o.support]

    scene.frame_set(frames[0])
    dg = bpy.context.evaluated_depsgraph_get()
    size_from = objects
    if feet:  # the figure the feet belong to, not the whole set
        rigs = {find(f.name, objects)[0] for f in feet}
        size_from = [m for m in layer.objects if m.type == "MESH" and (m in rigs or m.parent in rigs or any(
            d.type == "ARMATURE" and d.object in rigs for d in m.modifiers))]
    size = height_of(size_from, dg)
    limit = min(0.01, 0.005 * size) or 0.01
    max_slide = limit if o.max_slide is None else o.max_slide
    max_gap = limit if o.max_gap is None else o.max_gap

    poses, high = [], {f.name: [] for f in feet}
    for f in frames:
        scene.frame_set(f)
        dg = bpy.context.evaluated_depsgraph_get()
        poses.append(read_pose(objects, dg))
        for foot in feet:
            foot.read(dg)
            high[foot.name].append(heights(foot.points[-1], o.ground, supports, max(size / 4, 10 * max_gap), dg))
    moving = set()
    for before, now in zip(poses, poses[1:]):
        moving |= before.keys() ^ now.keys()  # shown or hidden
        moving |= {k for k in before.keys() & now.keys() if angle(before[k][0], now[k][0]) > 1e-3
                   or (before[k][1] - now[k][1]).length > 1e-6}
    if not moving:
        raise Unmeasured("nothing moves in these frames")

    res = {"frames": [frames[0], frames[-1]], "step": o.step, "measured": len(poses[0]), "moving": len(moving),
           "limits": {"slide": round(max_slide, 5), "gap": round(max_gap, 5), "jump_deg": o.max_jump, "step_deg": o.max_step,
                      "loop_deg": o.loop_deg, "loop_dist": o.loop_dist},
           "failed": [], "unmeasured": [], "feet": []}
    named = set(o.object or [])
    cameras = {x.name for x in objects if x.type == "CAMERA" and x.name not in named}  # a cut is not a spike
    out = {k for p in poses for k in p if k in cameras or k.startswith(tuple(o.ignore))}
    spun = bool(moving - out)
    if not (spun or feet or o.loop):
        raise Unmeasured("only cameras or --ignore'd things move, so there is nothing to check for spikes")
    res["spikes"] = check_spikes([{k: v for k, v in p.items() if k not in out} for p in poses], frames, o.max_jump, o.max_step)
    if res["spikes"]:
        res["failed"].append("spikes")
    move = np.array(o.ground_speed) * o.step * scene.render.fps_base / scene.render.fps
    for foot in feet:
        try:
            r = check_foot(foot, high[foot.name], frames, move, max_slide, max_gap, given.get(foot.name))
        except Unmeasured as e:
            res["unmeasured"].append(str(e))
            continue
        res["feet"].append(r)
        res["failed"] += [k for k, bad in (("slide", r["slide"] > max_slide), ("gap", abs(r["gap"]) > max_gap))
                          if bad and k not in res["failed"]]
    if o.loop:
        try:
            root = None
            if o.root:
                ob, bone = find(o.root, objects)
                root = f"{ob.name}:{bone}" if bone else ob.name
                if any(root not in p for p in poses):
                    raise Unmeasured(f"--root {o.root} is not among the measured objects")
            res["loop_jumps"], res["loop_hitches"] = check_loop(
                poses, root, set().union(*(f.keys for f in feet)), o.loop_deg, o.loop_dist)
            res["failed"] += [n for n, k in (("loop", "loop_jumps"), ("loop speed", "loop_hitches")) if res[k]]
        except Unmeasured as e:
            res["unmeasured"].append(str(e))
    res["verdict"] = "FAIL" if res["failed"] else "UNMEASURED" if res["unmeasured"] else "PASS"
    res["not_asked"] = [t for t, on in (("foot slide and ground gap (--feet)", feet), ("loop seam (--loop)", o.loop),
                                     (f"spikes on {', '.join(o.ignore)}", not o.ignore),
                                     ("spikes, as only cameras or ignored things move", spun)) if not on]
    return res


def report(r):
    say = lambda name, bad, text: print(f"  {'FAIL' if bad else 'pass'}  {name:<12} {text}")
    print(f"motion_check: frames {r['frames'][0]}-{r['frames'][1]}, {r['measured']} objects and bones read, {r['moving']} move")
    lim = r["limits"]
    for f in r["feet"]:
        stands = ", ".join(f"{a}-{b}" for a, b in f["contacts"]) + (" (guessed)" if f["guessed"] else "")
        print(f"  {f['foot']} stands on frames {stands}")
        say("foot slide", f["slide"] > lim["slide"], f"{f['slide']:.4f} on frames {f['slide_frames'][0]}-{f['slide_frames'][1]}, "
            f"{f['sliding_steps']} steps slide (limit {lim['slide']:.4f})")
        say("ground gap", abs(f["gap"]) > lim["gap"], f"{f['gap']:+.4f} at frame {f['gap_frame']}, {f['gap_frames']} frames over "
            f"(+ floats, - sunk; limit {lim['gap']:.4f})")
        for n in f["notes"]:
            print(f"        look: {f['foot']} {n}")
    say("spikes", r["spikes"], f"{len(r['spikes'])} found (limit {lim['jump_deg']:g} deg over its neighbours, {lim['step_deg']:g} deg a frame)")
    for s in r["spikes"][:8]:
        print(f"        {s['joint']} turns {s['deg']:g} deg into frame {s['frame']} (next to it: {s['neighbours_deg']:g})")
    if "loop_jumps" in r:
        say("loop pose", r["loop_jumps"], f"{len(r['loop_jumps'])} differ between last and first frame (limit {lim['loop_deg']:g} deg, {lim['loop_dist']:g})")
        for j in r["loop_jumps"][:8]:
            print(f"        {j['joint']} is off by {j['deg']:g} deg, {j['dist']:g} {j.get('note', '')}")
        say("loop speed", r["loop_hitches"], f"{len(r['loop_hitches'])} change speed at the seam")
        for h in r["loop_hitches"][:8]:
            print(f"        {h['joint']} {h['what']}")
    for u in r["unmeasured"]:
        print(f"  NOT MEASURED: {u}")
    if r["not_asked"]:
        print(f"  not checked: {'; '.join(r['not_asked'])}")
    print(f"VERDICT: {r['verdict']}")


def main():
    o = options(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
    try:
        r = measure(o)
        report(r)
    except Unmeasured as e:
        r = {"verdict": "UNMEASURED", "failed": [], "unmeasured": [str(e)]}
        print(f"  NOT MEASURED: {e}\nVERDICT: UNMEASURED")
    except Exception as e:  # a crash must never look like a pass, also without --python-exit-code
        traceback.print_exc()
        r = {"verdict": "UNMEASURED", "failed": [], "unmeasured": [f"{type(e).__name__}: {e}"]}
        print("VERDICT: UNMEASURED (the check itself broke)")
    if o.json:
        with open(o.json, "w", encoding="utf-8") as f:
            json.dump(r, f, indent=1)
    sys.stdout.flush()
    sys.exit({"PASS": 0, "FAIL": 1, "UNMEASURED": 2}[r["verdict"]])


if __name__ == "__main__":
    main()
