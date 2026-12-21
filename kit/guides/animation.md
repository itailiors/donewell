# Animation guide: narrated or story animated shorts (any tool)

For any short with characters, places and shots (a series episode, a cartoon, a toon or 3D story). Read with
`video.md`, `look.md`, and for Blender `blender.md` and `blender-look`; they are not repeated here. A project's own
playbook or bible wins where it speaks; the person's newer decision wins. KIT = a note from the kit owner's series.

## 1. Before building
- Write the person's spoken shots into the spec first, numbered, in their words; their sound words ("whoop whoop",
  "plunk") stay as sound cues on exact frames. KIT 2026-12-19
- Ask about every gap in one round, numbered, each with a recommendation. Never fill a gap silently or add a
  character, beat or line they didn't ask for: nobody sees the whole film in their head. KIT 2026-12-19
- Build and show every shot they describe, even "only if it fits": they cut it, not us. KIT 2026-12-19
- When they can't be asked (an unattended run), take the most literal reading, mark it TEMP on screen and in a
  numbered list of choices, and leave open wording (lines, signs) blank. OWN 2026-12-19 (overnight plan review)
- Write their camera words into the spec as a glossary of moves ("sweep" = a crane round and over the subject that
  settles on the object), so every builder reads them alike. KIT 2026-12-19
- Real models for anyone featured: search the art sources first, ask before a placeholder (background extras only).
  Count a cast from its source data, not a lineup picture. KIT 2026-12-19
- List what each character can really do (rigged limbs, keyed poses, a walk) before planning shots, and frame
  around what can't move yet. OWN 2026-12-19 (overnight review: nobody could walk; the plan assumed four walks)
- Fix the poses in stills and get them OK'd before animating: a fighter stands like one, a hit is a whole-body
  reaction, a prop that hits is held. KIT 2026-12-19
- Write a screen-direction map before drafting: per shot, line of action, camera side, travel direction, eyeline,
  entry and exit edge; each builder's brief quotes its row. OWN 2026-12-19 (overnight review: six risky cuts)
- Time shots to the voice: a scratch voice from a free local TTS, labelled temp, goes in the first cut; paid voices
  never run unattended. OWN 2026-12-19 (overnight review)
- Show the main character, or a glimpse, near the start; an object that stands for them doesn't hold. KIT 2026-12-19

## 2. Camera and cutting
- The camera always moves: one clear move per shot, hard or whip cuts with no blur across them, a hold on the hit.
  KIT 2026-12-19. Every move has a reason (follows someone or the object, or reveals), never an aimless drift. FOLK
- Two shots in a row never share the same camera energy (a sweep, then a walk). KIT 2026-12-19
- After a camera move ends, the subject performs (plays with a prop, reacts). KIT 2026-12-19
- 180-degree rule: draw the line between the two things that matter and keep every camera on one side from cut to
  cut; cross it only inside an unbroken move the viewer sees. Walks and chases keep one screen direction across
  cuts. FOLK
- Cut on action and keep the eye where it is: cut mid-movement, open the next shot with its subject where the eye
  already was. Match cuts and the loop to frame 0 depend on it. FOLK
- Show each new place once, wide, for 0.5-1 s before going close. FOLK
- In fast cutting the thing that matters sits near the centre, so a shot under a second reads at once; no rule of
  thirds in the vertical frame. FOLK (Fury Road's centred framing) + OWN 2026-12-19
- Room ahead of whoever walks or looks; the subject is the brightest, sharpest thing. FOLK
- Two characters' POVs back to back read as one person: bridge them with an over-the-shoulder. OWN 2026-12-19
- A film reference gives energy only (pace, a camera riding the action); copy nothing. KIT 2026-12-19

## 3. Sets and look
- Every set is finished in every frame: no empty world colour, unbuilt edges, gaps or bare rooms. Surroundings are
  a set like any other, never the background colour. KIT 2026-12-19 (an all-blue street read as a bug)
- Every surface has a material, never a plain box: a pattern or texture (bricks, planks, tiles, posters, rust), a
  little colour noise on large areas, bevelled edges that catch a highlight. KIT 2026-12-19
- Clutter that says who lives there, grouped (3-6 props in focus, more behind), quieter than the subject; every
  part of the frame holds something, even dim. KIT 2026-12-19; `blender-look` 5
- Each scene has its own light from a source you can see or name (a lamp, a projector, headlights): warm practicals
  against a cool ambient, a rim to separate characters. KIT 2026-12-19; `blender-look` 3
- Air where the place has air (specks, bubbles or dust, light shafts), thin so darks stay dark. A place meant to
  feel deep never shows its end (an alley goes on into the dark). KIT 2026-12-19
- Run that polish pass per shot, then look at the frame at phone size: subject brightest, nothing lost in black, no
  flat area. KIT 2026-12-19. Check value groups in greyscale at thumbnail size. OTHERS
  https://80.lv/articles/breakdown-building-lived-in-stylized-viking-environment-in-3d
- Toon looks (OTHERS, blogs and trade press; try on one shot first):
  - Shadow band = the base colour shifted cooler and more saturated, not a darker copy; Constant ramp, Standard
    view transform. https://geturna.com/en/guides/cel-shading-blender
  - One key, low fill, every other light one job; a rim per character through light linking.
    https://blendedboris.com/our-blog/tpost/toon-shading-anime-style-blender
  - Ink lines dark blue or brown, thinner with distance. https://cgiacademyhub.com/blog/toon-shading-freestyle-blender
  - Wear and light painted into flat-fill textures; all-procedural reads as "toon shader".
    https://vfxvoice.com/diversity-reigns-supreme-in-spider-man-across-the-spider-verse/
  - Haze from a fog box over the camera's view, not a world volume. https://mendboxstudio.com/guides/volumetric-fog-god-rays-blender

## 4. Motion
- A moving world: every character in frame moves (breath, weight, head, hands), not only the camera; when a prop
  moves, the hand and body holding it move too. A body still for more than about 1 s reads as a frozen model.
  KIT 2026-12-19
- Every place is alive: traffic, crowds reacting, bubbles rising, dials turning, lights passing. KIT 2026-12-19.
  Cheap crowds: instanced meshes moved by a shader, not rigs. OTHERS
  https://www.gamedeveloper.com/design/-i-abzu-i-and-the-challenge-of-conveying-emotions-through-game-design
- Machines move like what they are: an old lift at one steady pace with a rattle seen in the camera. KIT 2026-12-19
- The biggest hit at 24 fps: 2-frame hold on the wind-up, a fast speed ramp (not one soft ease), full squash on the
  contact frame, 5-frame hit-stop, sound 0-2 frames after, shake gone in 8-10 frames, one overshoot over 4-6, then
  a dead hold of about 10 (30 fps: add a quarter; 60: double). KIT 2026-12-19; OWN video audit 2026-12-14

## 5. Sound and music
- Sound effects are real recordings, few and good (a royalty-free library), or silence. Synthesized stand-ins
  "sound AI"; no placeholder sound in any draft the person watches. KIT 2026-12-19
- The sound is never empty and the start is never quiet. KIT 2026-12-19
- A music bed is not a sound effect: the real-recordings rule doesn't block it, but its source needs the person's
  OK. KIT 2026-12-19
- Music goes on last, scored to the finished cut. OTHERS (Kurzgesagt's process)
  https://www.lingq.com/en/learn-english-online/courses/689474/how-to-make-a-kurzgesagt-video-in-120-4887128/
- Bed mix: 18-22 dB under the voice, ducked 12-18 dB (attack about 150 ms, release about 600 ms), a 3-6 dB scoop at
  800 Hz-3 kHz; one lead at a time (voice; sound effects in the gaps; music dropped under big hits). On a phone at
  low volume, straining for words = music too loud. OTHERS
  https://www.speaksay.com/blog/background-music-voiceover-mixing-guide-2026
- Silence is a beat: take the music out for one or two moments per 60 s (the big hit, the reveal). OTHERS
  https://increditors.com/vertical-video-editing-guide/ , https://www.musicbed.com/articles/music/how-christopher-nolan-masters-music-in-films/
- The emotional engine is a theme planted early that returns: a short motif stated plainly and quietly near the
  start comes back at the emotional beat. Recurrence carries the feeling, not complexity. OTHERS
  https://www.cbr.com/pluto-saddest-story-ended-first-episode/ (PLUTO's "Cherished Memories")
- Action cues: a driving pulse on found or metal percussion, real engines with an organic layer, music that stops
  for a pause and slams back. OTHERS https://cuebycue.blogspot.com/2016/03/mad-max-fury-road-junkie-xl-2015.html
- A mood reference gets a reference card first: identity checked on the label's own tracklist, measurable traits
  (key, metre, tempo, instruments, harmony colour) with sources; traits that need ears go to the person to listen,
  never guessed. Then move them on purpose (another key, another tempo, our own motif). No title, artist, composer
  or show name in any prompt, no reference audio uploaded, no "in the style of". OWN 2026-12-19 (PLUTO study)
- Generated music: check the licence first. Suno allows commercial use only on a paid plan, for clips downloaded
  through Suno within the allowance; free-tier output is personal only. OTHERS https://suno.com/terms (effective
  2026-09-03). Free libraries: read the full terms; the YouTube Audio Library is unclear off YouTube.

## 6. Process and checks
- Stitch a full rough cut first from whatever exists (stills, old clips, scratch voice, captions), shot number and
  timecode burned into the review copy; then replace slot by slot and restitch after each. OWN 2026-12-19
  (overnight review: one late stitch as the only deliverable leaves nothing if the run stalls)
- Blocking before depth: cameras moving in the real sets for every shot before any shot gets full animation; the
  riskiest shot is time-boxed, with a fallback already in the cut. OWN 2026-12-19
- Builders run one at a time, each with fresh context (a subagent per shot); the overseer reads short summaries,
  not frame sheets. A builder commits only on a clean render; two failures in a row = restore, keep the previous
  version, log the error, move on. OWN 2026-12-19 (two build sessions hit the context limit in under 2 hours)
- A defect a builder names in its own report (a detached or wrong-size limb, a gap, an unbuilt area, empty world
  colour) blocks that clip from any cut the person sees until fixed or waived by them by name; "TEMP" or "known
  issue" doesn't clear it. KIT 2026-12-19
- Per clip, a `fresh-viewer` pass on close frames with one fixed question: "anything broken, detached, the wrong
  size, unbuilt, or standing still?" OWN 2026-12-19
- Automated checks in the cut script: fail a shot whose sample frames are mostly flat world colour, and a slot
  whose characters don't move apart from the camera; until measured, check by eye on a sheet every 4 frames. OWN
  2026-12-19
- That sheet finds standing still; it misses one-frame pops. Around every action, contact and cut, look at
  consecutive frames too (up to 32, half before and half after). OTHERS 2026-12-21 (a Unity recording tool)
  https://github.com/hatayama/unity-cli-loop/tree/2ef564b4/.claude/skills/uloop-record-video
- When a motion fix doesn't hold, render the frames just before and after the problem side by side and list every
  difference. OTHERS 2026-10-21 (Opus 5.5) https://nervegna.substack.com/p/how-to-build-a-motion-design-studio
- Measure and look; failing either is a fail. A check counts only after it has caught a defect planted on purpose.
  What to measure, with sources: `blender.md`, "If it moves". OTHERS 2026-12-21 (links there)
- Every note the person gives on a draft becomes a rule in the project's playbook that session. `workflow.md` 9
- The person's eye and ear, then real retention after posting, judge. AI scores never gate; `fresh-viewer` only says
  what a first-time viewer takes away. `workflow.md` 8 (OWN 2026-12-14)
