// SessionStart hook. startup/clear: a job's handoff, written as a brief, becomes this session's brief.
// Handoffs are one file per job in .claude/state/handoffs/, so two sessions in one folder don't pick up
// each other's work; with more than one waiting, Claude asks which job unless the first message says.
// compact: re-anchor on the brief and the Definition of done, since rules slip after compaction.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readEvent, load, save, context, config, root, stateDir, briefFile, BRIEF, HANDOFF_DIR, currentBranch, handoffBranch, hubRepos } from './workflow-lib.mjs';

const ev = await readEvent();
const cfg = config();
const s = load(ev.session_id);
const read = f => { try { return fs.readFileSync(path.join(root(), f), 'utf8'); } catch { return ''; } };

const MY_BRIEF = briefFile(ev.session_id);
if (ev.source === 'compact') {
  const brief = read(MY_BRIEF) || read(BRIEF);
  context('SessionStart', [
    'Context was just compacted. Before the next edit: re-read the Definition of done in CLAUDE.md and the rules for the files you are touching.',
    brief ? `This session's brief (${MY_BRIEF}):\n${brief.slice(0, 4000)}` : 'No brief file exists for this work.',
  ].join('\n'));
  process.exit(0);
}

// Handoffs waiting inside the child repos, so the session can find the job the person means (newest first).
function hubHandoffs() {
  const lines = [];
  for (const r of hub) {
    let files = [];
    try { files = fs.readdirSync(path.join(root(), r, HANDOFF_DIR)).filter(f => f.endsWith('.md')); } catch {}
    for (const f of files) {
      const p = path.join(root(), r, HANDOFF_DIR, f);
      const t = fs.readFileSync(p, 'utf8');
      const goal = (t.match(/^\s*[-*]?\s*\**goal\**\s*[:=-]\s*(.+)$/im) || [])[1] || '';
      lines.push({ m: fs.statSync(p).mtimeMs, s: `- ${r}/${HANDOFF_DIR}/${f}${handoffBranch(t) ? ` (branch ${handoffBranch(t)})` : ''}: ${goal.slice(0, 100)}` });
    }
  }
  if (!lines.length) return [];
  return [`Job handoffs waiting in the repos (use the one ${cfg.person}'s message is about, on its branch; leave the others alone):`, ...lines.sort((a, b) => b.m - a.m).slice(0, 12).map(l => l.s)];
}

// A folder of repos (e.g. a projects folder): each job's work, brief and handoff belong in its own repo.
const hub = hubRepos();
const hubNote = hub.length ? [
  `This session started in a folder that holds ${hub.length} repos (${hub.slice(0, 15).join(', ')}${hub.length > 15 ? ', ...' : ''}), not in one repo.`,
  `Work belongs in the repo the job is about. In the first brief, add "Repo: <name>" (edits inside other repos are blocked until it is there), use that repo's CLAUDE.md, run git as \`git -C <repo> ...\`, and keep its handoff in <repo>/${HANDOFF_DIR}/<job>.md.`,
  `If another session may be working in that repo, give this job its own worktree: \`git -C <repo> worktree add ../<repo>-<job> -b claude/<job>\` and say "Repo: <repo>-<job>".`,
  `Only work in this folder itself when the job spans several repos. Tell ${cfg.person} in one line, once, that sessions started in the repo's own folder keep jobs apart best.`,
  ...hubHandoffs(),
].join('\n') : '';

// A repo with no CLAUDE.md (a new project): the first brief sets it up from the DoneWell kit, adding only what fits.
if (!hub.length && !read('CLAUDE.md')) {
  const kit = path.join(os.homedir(), '.claude', 'donewell', 'kit', 'MANIFEST.md');
  context('SessionStart', [
    'This repo has no CLAUDE.md yet. Add one step to your first brief: set the repo up with the `new-repo` skill (kit index: ' + kit.replace(/\\/g, '/') + '). It adds a CLAUDE.md under 40 lines, docs/taste.md and .claude/workflow.json, plus only the starters and guides that fit this repo, on a branch. Skip this when the first message is a small change.',
    fs.existsSync(kit) ? '' : 'The kit is not installed on this machine (no MANIFEST.md): write a CLAUDE.md under 40 lines (what it is, how to run it, how to check a change, a "Definition of done") and say the kit was missing.',
    `Checks found for this repo so far: ${cfg.checks.join('; ')}.`,
    `Project-specific taste rules go in docs/taste.md; ${cfg.person}'s corrections land there.`,
  ].filter(Boolean).join('\n'));
  process.exit(0);
}

// Handoffs from the last two days that no session has picked up since they were written.
const DAY2 = 2 * 24 * 3600 * 1000;
const claimedFile = path.join(stateDir(), 'handoffs-claimed.json');
let claimed = {};
try { claimed = JSON.parse(fs.readFileSync(claimedFile, 'utf8')); } catch {}
const waiting = [];
let names = [];
try { names = fs.readdirSync(path.join(root(), HANDOFF_DIR)).filter(f => f.endsWith('.md')); } catch {}
for (const f of names) {
  const rel = `${HANDOFF_DIR}/${f}`;
  const mtime = fs.statSync(path.join(root(), rel)).mtimeMs;
  if (Date.now() - mtime < DAY2 && !(claimed[rel] >= mtime) && /done\s*=/i.test(read(rel))) waiting.push({ rel, mtime, branch: handoffBranch(read(rel)) });
}

// Older setups wrote one shared docs/HANDOFF.md; use it only when no job has its own file.
if (!waiting.length) {
  const full = path.join(root(), cfg.handoffFile);
  try {
    const mtime = fs.statSync(full).mtimeMs;
    if (Date.now() - mtime < DAY2 && !(claimed[cfg.handoffFile] >= mtime) && /done\s*=/i.test(read(cfg.handoffFile))) waiting.push({ rel: cfg.handoffFile, mtime, branch: handoffBranch(read(cfg.handoffFile)) });
  } catch {}
}
// A handoff names its branch: only one for the branch this session is on is picked up by itself. The rest are
// other jobs' (a session in the main checkout must not take over last night's feature work).
const here = currentBranch();
// In the folder of repos nothing is picked up by itself: a handoff left here belongs to some earlier job.
const elsewhere = waiting.filter(w => hub.length || (w.branch && here && w.branch !== here));
for (const w of elsewhere) waiting.splice(waiting.indexOf(w), 1);
const elsewhereNote = elsewhere.length ? [
  hub.length ? 'Earlier jobs left handoffs in this folder itself:' : `Other jobs left handoffs on other branches (this session is on ${here}):`,
  ...elsewhere.map(w => `- ${w.rel}${w.branch ? ` (branch ${w.branch})` : ""}`),
  `They are not this session's work. Pick one up only if ${cfg.person}'s first message is about that job: then switch to its branch (or its worktree) first and use that file as your brief.`,
].join('\n') : '';
const claim = rel => { claimed[rel] = Date.now(); fs.mkdirSync(stateDir(), { recursive: true }); fs.writeFileSync(claimedFile, JSON.stringify(claimed)); };
const next = cfg.waitForGo ? 'ask for "go"' : 'carry on with the next step';

const out = hubNote ? [hubNote] : [];
if (s.brief === 'none' && waiting.length === 1) {
  const { rel } = waiting[0];
  fs.mkdirSync(path.join(root(), path.dirname(MY_BRIEF)), { recursive: true });
  fs.writeFileSync(path.join(root(), MY_BRIEF), read(rel));
  claim(rel);
  s.brief = 'shown';
  save(ev.session_id, s);
  out.push(`The handoff in ${rel} is written as a brief and saved to ${MY_BRIEF}. If ${cfg.person}'s first message continues that work, show them its Goal, Done = and Next step in 4 lines and ${next}. If they ask for something else, write a new brief.`);
} else if (s.brief === 'none' && waiting.length > 1) {
  const list = waiting.sort((a, b) => b.mtime - a.mtime).map(w => {
    const goal = (read(w.rel).match(/^\s*[-*]?\s*\**goal\**\s*[:=-]\s*(.+)$/im) || [])[1] || '';
    return `- ${w.rel} (${new Date(w.mtime).toTimeString().slice(0, 5)}): ${goal.slice(0, 120)}`;
  });
  out.push([
    `More than one job in this folder left a handoff (other sessions may be working here too):`,
    ...list,
    `If ${cfg.person}'s first message names one of these jobs, read that file, write it to ${MY_BRIEF} as your brief, and ${next}. If it is only "continue" or unclear, ask in one line which job to continue. Never edit another job's files.`,
  ].join('\n'));
}
if (elsewhereNote) out.push(elsewhereNote);
if (out.length) context('SessionStart', out.join('\n\n'));
