// UserPromptSubmit hook. The person can just talk: this turns every session onto the briefed path.
// - First message with no "Done =" line: Claude writes a brief and shows it, then starts at once.
//   With waitForGo (workflow.json, or CLAUDE_WORKFLOW_WAIT_FOR_GO=1) it waits for "go" instead.
// - A message that is already a brief (has "Done ="): accepted as the approved brief.
// - "go" / "yes" / "ok" after a brief: opens the edit gate (see brief-gate.mjs).
// - "quick:" at the start, or "skip brief": no brief for this session.
// - A tiny, clear change ("make this button blue"): no brief, done straight away, capped at a few files.
// - A correction once work is under way: fix it, and turn it into a rule or a check the same turn.
// - New work (a vision, not a question, not small, not "quick:"): a vision pass first (pstack sharpen + reframe)
//   writes a "Vision →" section at the top of the brief, and the pstack skills are routed by situation
//   (pstack-routes.mjs), so nobody has to pick one.
import fs from 'node:fs';
import path from 'node:path';
import { readEvent, load, save, context, config, root, stateDir, ensureStateDir, lastTurn, briefGateOff, canWork, briefFile, notFromPerson, kitShown } from './workflow-lib.mjs';
import { ROUTES, pstackDir } from './pstack-routes.mjs';
const KIT = kitShown();

const ev = await readEvent();
const prompt = String(ev.prompt || '');
// A helper's report or a notice is not the person talking: no brief, no "go", no correction.
if (notFromPerson(prompt)) process.exit(0);
const BRIEF = briefFile(ev.session_id);
const s = load(ev.session_id);
const cfg = config();
const out = [];

// Hebrew yes-words count too; \b doesn't see Hebrew letters, so the end of the word is a Unicode-aware lookahead.
const APPROVE = /^\s*(go|go ahead|yes|yep|yeah|ok|okay|approved?|do it|sounds good|looks good|lgtm|ship it|start|כן|יאללה|סבבה|קדימה)(?![\p{L}\p{N}_])[\s.!,]*/iu;
// "yes but change X", "ok wait", "yeah no": not a go. A go is short, or a go plus an addition with no "but".
const HOLD = /\b(but|wait|hold|no|not|don'?t|change|instead|except|first|before|question|why|how|what)\b|\?|(^|\s)(אבל|רגע|לא|תשנה|למה|איך)(?![\p{L}])/iu;
// "go" can sit on any line or after answers to the brief's questions ("a, yes / go"): one part must be a go,
// and no part may hold a "but".
const ANSWER = /^\s*[a-d1-9][.,):]\s*/i;
const isGo = p => {
  if (p.trim().split(/\s+/).length > 25) return false;
  const parts = p.split(/\n|\s\/\s|;/).map(x => x.replace(ANSWER, '')).filter(x => x.trim());
  return parts.some(x => APPROVE.test(x)) && !parts.some(x => HOLD.test(x.replace(APPROVE, '')));
};
// A brief is on screen only if the last reply asked for "go" or has a "Done =" line of its own.
const SHOWED_BRIEF = /reply\s+"?go"?|^\s*[-*]?\s*\**done\s*=(?!\s*\**\s*(met|not met|not run|partly met)\b)/im;
const CORRECTION = /\b(no[,.!]|not (what|right|it)|still (not|wrong|bad|looks|sounds)|again\b|i (said|told you|asked)|didn'?t|doesn'?t (work|look|sound|feel)|wrong|worse|ugly|slop|dog ?shit|confusing|hard to understand|looks the same|same (video|thing)|undo|revert)\b/i;
const HAS_BRIEF = /^\s*[-*]?\s*done\s*=/im;
// Small: short, one concrete change, nothing to decide. Anything vague or new goes through the brief.
const SMALL_VERB = /^\s*(please\s+|can you\s+|could you\s+)?(make|change|set(?!\s+up)|rename|move|swap|bump|turn|use|remove|delete|hide|show|center|centre|align|fix (the )?typo|replace|increase|decrease|lower|raise|shorten|lengthen)\b/i;
const NOT_SMALL = /\b(new|build|create|design|redesign|rework|refactor|research|plan|why|how|figure|improve|better|nicer|cool|fun|feel|polish|confusing|slop|all|every|whole|entire|feature|system|mode|level|page|screen|video|trailer|game|app|kit|repo|setup|set ?up|and then|also)\b|\?\s*$/i;
const isSmall = p => SMALL_VERB.test(p) && !NOT_SMALL.test(p) && p.trim().split(/\s+/).length <= 25 && !/\n\s*\S/.test(p.trim());
// A question to answer, not work to brief. "can we add co-op?" asks for work; "can I run it on Linux?" does not.
const QUESTION = /^\s*(what|why|how|where|when|who|which|whose|is|are|was|were|does|(do|did) (you|we|i|they)|should|shall|explain|tell me)\b/i;
const ASKS_FOR_WORK = /^\s*(please\s+)?((can|could|would|will) (you|we)|how about|what about|what if)\b|^\s*let'?s\b/i;
// Hebrew question words (\b doesn't see Hebrew letters, hence the Unicode-aware lookahead).
const HE_QUESTION = /^\s*(מה|למה|איך|האם|מתי|איפה|מי|כמה|איזה|איזו|מדוע)(?![\p{L}])/u;
const words = p => p.trim().split(/\s+/).filter(Boolean).length;
// Only a clear question skips the vision pass; anything else gets it, with "if this is only a question, answer it".
// A regex that guesses wrong must cost a few extra lines, never a skipped vision.
const isQuestion = p => /^\s*(explain|tell me)\b/i.test(p) ||
  (/[?？]\s*$/.test(p.trim()) && !ASKS_FOR_WORK.test(p) && (QUESTION.test(p) || HE_QUESTION.test(p) || words(p) <= 8));
// Picking up earlier work, not a new vision ("continue with a new boss fight that..." is a vision).
const CARRY_ON = /^\s*(do the next task|next task|continue|carry on|keep going|resume|read the handoff|do what'?s in the handoff)\b/i;
// "ok, make me a landing page for..." opens with a yes-word but is a new ask; a bare "go" or "yes do it" is not.
const isVision = p => !isQuestion(p) && !(isGo(p) && words(p.replace(APPROVE, '')) <= 3) && !(CARRY_ON.test(p) && words(p) <= 5) && words(p) >= 4;
// Mid-job, a message that adds a new piece of work rather than tweaking the current one.
const ADDS = /^\s*(also|and also|plus|oh and|one more thing|another thing|new idea|next,?|i (also )?want|i'?d (also )?like|let'?s (also )?(add|make|build|do)|(can|could) (you|we) (also )?(add|make|build)|add)\b|^\s*(גם|עוד דבר|בוא נוסיף|תוסיף|אני רוצה)(?![\p{L}])/iu;
const isAddition = p => ADDS.test(p) && words(p) >= 6 && !isQuestion(p) && !isSmall(p.replace(ADDS, ''));
// Non-code work: the repo's own playbooks and blender-look, not poteto-mode.
const MEDIA = /\b(videos?|trailers?|reels?|animations?|animated|blender|3d|artwork|illustrations?|posters?|logos?|songs?|music|jingles?|soundtracks?|sfx|sound effects?|voice-?overs?|thumbnails?)\b/i;
const mediaRepo = () => {
  try { if (fs.readdirSync(root()).some(f => f.endsWith('.blend'))) return true; } catch {}
  try { const pkg = JSON.parse(fs.readFileSync(path.join(root(), 'package.json'), 'utf8')); return !!({ ...pkg.dependencies, ...pkg.devDependencies }).remotion; } catch { return false; }
};
// pstack's folder is named once per message ("<pstack> = ..."), then written <pstack>.
const skill = name => `<pstack>/skills/${name}/SKILL.md`;

// The vision pass: steps 2 and 3 of the brief for new work. pstack missing: the same questions, from memory.
function visionSteps(pstack, media) {
  const { person } = cfg;
  const steps = [];
  steps.push(pstack
    ? `2. VISION PASS. ${person} states a vision; you turn it into the prompt a top professional would hand over. Read ${skill('sharpen')} and follow it on their message. Then read ${skill('reframe')} for the words only: the 3-6 expert terms that change what gets built, one neighbouring field that solved the same shape, and what they did not mention but should care about (cite a reference only after opening it; no term list in chat).`
    : `2. VISION PASS (pstack is not installed, so from these questions; install.mjs turns pstack on). ${person} states a vision; you turn it into the prompt a top professional would hand over. Ask: what would a top professional do here that they did not ask for; what raw material would they start from; which methods and tools; what, other than you or them, would show the result is right; and what are the expert words for what they are building.`);
  steps.push('   Draw on the repo\'s taste/playbook files (CLAUDE.md names them, docs/taste.md, ' + KIT + '/taste.md) so it matches what they already like. Write the result as the first section of the brief, "Vision →": their idea rewritten as that prompt, covering how it looks (references by name), how it behaves (what someone sees and does, step by step), and what top work in this field includes that they did not ask for. 3 lines for a fix, up to 10 for something new. A choice an experiment can settle: prototype it and pick. A taste choice no experiment settles: your default under Choices made, unless the taste files say how they pick (e.g. 2-3 directions side by side); then do that.');
  if (media) steps.push('3. Non-code work (video, Blender, art, music): not poteto-mode. Use the repo\'s own playbooks (CLAUDE.md names them; ' + KIT + '/guides/ has video.md, blender.md, look.md), the blender-look skill before any Blender Python, and the suno skill for audio. Check = what you will look at or listen to, then a fresh-viewer take-away compared with the Goal.' + (pstack ? ` If it is really code (a page, an app, game logic, a player or editor for media), use the code lane instead: read <pstack>/docs/harness/claude-code.md, then ${skill('poteto-mode')} and the playbook that fits.` : ''));
  else if (pstack) steps.push(`3. Code work: read <pstack>/docs/harness/claude-code.md once, then ${skill('poteto-mode')} and the playbook that fits (<pstack>/skills/poteto-mode/playbooks/: feature, bug-fix, refactoring, prototype, perf-issue, investigation); its verification steps go in "Check". Merge, never run twice: its "restate the goal" is the brief's Goal line; its verify step is the brief's Check and your Checked / Not checked lines; its Opening a PR / Shipping / Babysit steps are the kit's draft PR; skip /deslop and Bugbot (not here). A change of a few files stays in this session, even where a playbook calls delegation mandatory (its own "smallest safe decomposition"); delegate or arena only when the work really splits. If it turns out to be non-code (video, Blender, art, music), use the repo's playbooks and blender-look instead.`);
  else steps.push('3. pstack is not installed, so there is no playbook to read: plan the Check yourself (tests, build, the real app or render), and look at the result.');
  if (pstack) steps.push([
    `   Skills by situation: when one comes up, read ${skill('<name>')} and follow it, without asking ${person} whether to:`,
    ...ROUTES.filter(r => r.by === 'router' && !['sharpen', 'reframe', 'poteto-mode'].includes(r.skill)).map(r => `   - ${r.when} → ${r.skill}`),
    `   Never also run ${ROUTES.filter(r => r.by === 'kit').map(r => r.skill).join(', ')}: the brief, handoffs, done gate, /code-review and rules-from-notes already do those jobs. Full table: ${KIT}/pstack-routing.md.`,
  ].join('\n'));
  return steps;
}
const smallText = why =>`${why} Do it now with no brief, in at most ${cfg.smallFiles} files. If it turns out to need more files or a decision, stop and write a brief instead. End with one "Checked:" line (what you ran or looked at).`;

if (s.brief === 'small') { s.brief = 'none'; s.smallFiles = []; } // each new message is judged again

if (briefGateOff() && s.brief === 'none') {
  s.brief = 'approved';
} else if (/^\s*quick:|skip brief/i.test(prompt)) {
  s.brief = 'approved'; s.quick = true;
  out.push(`${cfg.person} asked for quick mode: no brief this session. Still end any change with "Checked:" and "Not checked:" lines.`);
} else if (isGo(prompt) && (s.brief === 'shown' || (s.brief === 'none' && SHOWED_BRIEF.test(lastTurn(ev.transcript_path).text)))) {
  // "go" after a brief (written to the file, or only shown in chat)
  s.brief = 'approved';
  const rest = prompt.replace(ANSWER, '').replace(APPROVE, '').trim();
  out.push(`${cfg.person} approved the brief in ${BRIEF}. Work to it now, without asking again.` + (rest ? ' Fold in what they added after "go".' : ''));
} else if (s.brief === 'none' && HAS_BRIEF.test(prompt)) {
  ensureStateDir();
  fs.mkdirSync(path.join(root(), path.dirname(BRIEF)), { recursive: true });
  fs.writeFileSync(path.join(root(), BRIEF), prompt);
  s.brief = 'approved';
  out.push(`This message is already a brief (it has a "Done =" line), saved to ${BRIEF}. Restate its Goal in one line and start. If it has a "Not in this round" line, first add an "Off limits:" line to ${BRIEF} with the paths that covers (e.g. \`engine/**\`), and ask before changing anything it names.`);
} else if (s.brief === 'none' && isSmall(prompt)) {
  s.brief = 'small'; s.smallFiles = [];
  out.push(smallText(`Small change from ${cfg.person}.`));
} else if (s.brief === 'none') {
  const wait = cfg.waitForGo;
  const vision = isVision(prompt);
  s.vision = vision; // brief-gate holds edits until the written brief has its "Vision →" section
  const pstack = pstackDir();
  const question = pstack ? ` (how code works → read ${skill('how')}; why it is this way → ${skill('why')})` : '';
  const fields = 'Goal (one sentence, their words) / Known / Done = (one line they could check at a glance) / Check (commands, renders, screenshots, what you will look at or listen to) / Not in this round / Off limits (paths you won\'t change, from Not in this round, e.g. engine/**) / ' + (wait ? 'Questions (max 3, as choices, only what no experiment can settle).' : 'Choices made (for anything open, the default you picked and why).');
  out.push([
    wait
      ? `BRIEF FIRST (enforced: edits are blocked until ${cfg.person} says "go").`
      : `BRIEF FIRST, THEN START (enforced: edits are blocked until the brief is written; no "go" needed).`,
    ...(pstack ? [`<pstack> = ${pstack}`] : []),
    `${cfg.person} talks the way they think. Do not start building from their raw words. If this message is only a question, answer it${question}.`,
    `If it is a tiny, clear change (one or two files, nothing to decide, like a colour or a label), write "Small: <the change in one line>" to ${BRIEF} and do it straight away (up to ${cfg.smallFiles} files). Otherwise:`,
    '1. Look before asking: CLAUDE.md, ' + cfg.handoffFile + ', the taste/playbook files CLAUDE.md names, `gh pr list` and `git branch -r` for overlapping work.',
    ...(vision ? visionSteps(pstack, MEDIA.test(prompt) || mediaRepo()) : [
      '2. Ask yourself, silently: what would a top professional do here that they did not ask for; what raw material would they start from; which methods and tools; and what, other than you or them, would show the result is right (pstack "sharpen" idea).',
      '3. If pstack is installed (find ~/.claude/plugins/**/pstack/skills/poteto-mode/playbooks/), read the playbook that fits this task (feature, bug-fix, refactoring, prototype, perf) and use its verification steps in "Check".',
    ]),
    vision
      ? `4. Write the brief to ${BRIEF} (writing it is allowed), under 350 words: Vision → (from step 2) / ${fields}`
      : `4. Write the brief to ${BRIEF} (writing it is allowed), under 250 words: ${fields}`,
    wait
      ? `5. Show it in chat in under ${vision ? 16 : 12} lines${vision ? ' (Vision → first, in up to 5 lines)' : ''} and end with: Reply "go", or tell me what to change.`
      : `5. Show it in chat in under ${vision ? 12 : 8} lines${vision ? ' (Vision → first, in up to 5 lines)' : ''}, then start the work in the same turn. Do not ask for "go"; ${cfg.person} trusts you to proceed and can stop you anytime. Stop and ask only before deleting their work, publishing, spending money, a choice that can't be undone, or going past the brief's "Not in this round".`,
  ].join('\n'));
} else if (canWork(s, cfg) && CORRECTION.test(prompt)) {
  s.corrections = (s.corrections || 0) + 1;
  ensureStateDir();
  fs.appendFileSync(path.join(stateDir(), 'corrections.jsonl'), JSON.stringify({ at: new Date().toISOString(), session: ev.session_id, text: prompt.slice(0, 600) }) + '\n');
  out.push([
    `This reads like a correction from ${cfg.person}. In this same turn:`,
    '1. Fix it.',
    `2. Add it as a "Done =" line in ${BRIEF}.`,
    `3. Make it not happen again, at the highest level that works: a check in a script or test first, otherwise a one-line rule in ${cfg.rulesFile === 'CLAUDE.md' ? 'the taste/playbook file CLAUDE.md names' : cfg.rulesFile}, tagged ${cfg.tag} ${new Date().toISOString().slice(0, 10)}.`,
    cfg.waitForGo ? '4. If their message changes the goal, rewrite the brief instead and wait for "go".' : '4. If their message changes the goal, rewrite the brief, show it in a few lines, and carry on.',
  ].join('\n'));
} else if (canWork(s, cfg) && !s.quick && isAddition(prompt)) {
  // New work dropped in mid-job ("also add online co-op") gets the same vision pass, scoped to the addition.
  const pstack = pstackDir();
  out.push([
    `This adds new work to the job. Before building it, run the vision pass on this part only:`,
    pstack
      ? `read ${pstack}/skills/sharpen/SKILL.md and follow it on their message, then ${pstack}/skills/reframe/SKILL.md for the words only (the few expert terms that change what gets built).`
      : 'ask what a top professional would add here, what raw material and methods they would use, and what would show it is right.',
    `Add it to ${BRIEF} as "Vision → (added): ..." (how it looks, how it behaves) with its own "Done =" line, show that in up to 3 lines, then carry on. If it is really a separate job, say so in one line and suggest a new session instead.`,
  ].join('\n'));
}
save(ev.session_id, s);
if (out.length) context('UserPromptSubmit', out.join('\n'));
