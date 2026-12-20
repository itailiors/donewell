// Stop hook. (1) Work that changed files is not "done" until the reply says what was checked and
// what was not, and (for code) a test, build or render really ran after the last change and passed. (2) Past the context budget, write the handoff in brief format before going on.
import path from 'node:path';
import { readEvent, load, save, lastTurn, turnText, config, HANDOFF_DIR, readBrief, doneTest, DONE_REPORTED, currentBranch, hubRepos, briefRepo, root, proofOfRun, knownChecks, runFailed, failLine } from './workflow-lib.mjs';

const ev = await readEvent();
if (ev.stop_hook_active) process.exit(0);
const s = load(ev.session_id);
const cfg = config();
const { text, tokens } = lastTurn(ev.transcript_path);
const block = msg => { save(ev.session_id, s); process.stderr.write(msg + '\n'); process.exit(2); };

// Only in waitForGo mode can a reply end on a brief with no work behind it; by default the brief and the work share a turn.
const showsBrief = cfg.waitForGo && /reply "go"|^\s*[-*]?\s*\**done\s*=(?!\s*\**\s*(met|not met|not run|partly met)\b)/im.test(text);
// The brief's own test of done must be reported on, run on what is delivered (not on an earlier draft).
const done = doneTest(readBrief(ev.session_id));
// "Checked:" is only Claude's word, so also read what ran: code changed this turn needs a test, build or render
// run after the last change, and that run must have passed (or the reply must say plainly that it fails).
const NOT_RUN = /done\s*=\s*\**\s*not run\b[^\n]{4,}/i;
const OWNS_FAIL = /done\s*=\s*\**\s*(not met|partly met)\b|not checked:?[^\n]*\bfail|\b(still|tests?|build|it)\s+(fails|failing|failed)\b/i;
function proofProblem() {
  if (cfg.proofCheck === false || NOT_RUN.test(text)) return '';
  const known = knownChecks(cfg, readBrief(ev.session_id));
  const p = proofOfRun(ev.transcript_path, known);
  if (!p.code.length) return ''; // docs, briefs and notes only
  const files = p.code.slice(0, 3).join(', ') + (p.code.length > 3 ? ` and ${p.code.length - 3} more` : '');
  if (!p.last) {
    if (!known.length && !p.before) return ''; // nothing is known to run in this repo, so there is nothing to hold it to
    const run = known.length ? known.slice(0, 3).map(k => '`' + k + '`').join(' or ') : 'the check you ran before the change';
    return `Not done yet: you changed ${files}, but no test, build or render ran after your last change, so "Checked:" would only be your word. Run ${run} now and report what it printed. If it really can't run here, write "Done = not run: <why>" under Not checked.`;
  }
  if (runFailed(p.last.result) && !OWNS_FAIL.test(text))
    return `Not done yet: the last check after your change failed (\`${p.last.cmd.slice(0, 80)}\`: ${failLine(p.last.result)}). Fix it and run it again, or say plainly that it fails: "Done = not met: <what fails>".`;
  return '';
}

if ((s.edits || 0) > (s.checkedAtEdits || 0) && !showsBrief) {
  const checked = /^\s*\**checked:?\**/im.test(text);
  const notChecked = /not checked:?/i.test(text);
  const doneOk = !done || s.brief === 'small' || DONE_REPORTED.test(text);
  const proof = proofProblem();
  const format = !(checked && (notChecked || s.brief === 'small')) || !doneOk;
  if (format || proof) {
    s.checkedAtEdits = s.edits; // nudge once per batch of edits
    block([
      ...(proof ? [proof] : []),
      ...(format ? [
        checked && notChecked
          ? `Not done yet: your reply doesn't say whether the brief's Done = was met: "${done.slice(0, 200)}".`
          : 'Not done yet: files changed, but your reply has no "Checked:" and "Not checked:" lines.',
        ...(done ? [`Run that Done = test on exactly what you are delivering, after your last change (for a video: the final draft's own files, not an earlier draft's). Then write "Done = met on <file or commit>: <result>" under Checked, or "Done = not met" / "Done = not run on <file>: <why>" under Not checked.`] : []),
        'Before you finish:',
        ...cfg.checks.map(c => '- ' + c),
        ...(cfg.judge.length ? [`Then judge it the way ${cfg.person} will:`, ...cfg.judge.map(c => '- ' + c)] : []),
        `End the reply with "Checked: <what you ran or looked at, with results>" and "Not checked: <what you could not check, and what ${cfg.person} should look at or listen to>".`,
      ] : []),
    ].join('\n'));
  }
  s.checkedAtEdits = s.edits;
}

// A written brief must also reach the chat, so the person sees what is being built (once per brief).
if (s.showBrief === 'pending') {
  s.showBrief = 'done';
  if (!/^\s*[-*]?\s*\**(goal|done\s*=)/im.test(turnText(ev.transcript_path)))
    block(`You wrote the brief but ${cfg.person} hasn't seen it. Before you finish, put it in your reply in under 8 lines: Goal, Done =, Check, and any choices you made.`);
}

const hubRepo = hubRepos().length ? briefRepo(readBrief(ev.session_id)) : '';
const branchNow = currentBranch(hubRepo ? path.join(root(), hubRepo) : root());
const handoffPath = hubRepo ? `${hubRepo}/${HANDOFF_DIR}/<job>.md` : `${HANDOFF_DIR}/<job>.md`;
if (tokens > cfg.handoffAtTokens && !s.handoffWritten && !s.handoffNudged) {
  s.handoffNudged = true;
  block([
    `Context is at about ${Math.round(tokens / 1000)}k tokens, where quality drops and compaction is near.`,
    `Finish the current step, then write ${handoffPath} as a brief for the next session, where <job> is this job's name in 1 to 3 words (for example login-bug). Other sessions in this folder keep their own files there, so use this job's name each time.`,
    `Right under "Job: <job>", add "Branch: ${branchNow || '<the branch this job is on>'}". A new session picks the handoff up by itself only on that branch, so jobs in the same folder don't take over each other's work.`,
    `Goal / Known (what is done, with PRs and files) / Done = / Check / Not in this round / Next step / ${cfg.person}'s notes so far.`,
    `Start the handoff with "Job: <job>". Then tell ${cfg.person} in one line: "I wrote the handoff. Start a fresh session with /clear and it picks up from there."`,
  ].join('\n'));
}
save(ev.session_id, s);
