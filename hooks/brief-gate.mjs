// PreToolUse hook (Edit|Write|MultiEdit|NotebookEdit|Bash). Blocks changes until a brief is written
// (and, with waitForGo, until the person has said "go"), blocks changes to ask-first paths the brief doesn't allow,
// and records edits so the done gate knows work happened.
import path from 'node:path';
import { readEvent, load, save, rel, root, ensureStateDir, config, briefGateOff, canWork, briefAsk, briefFile, isBriefPath, HANDOFF_DIR, offLimits, readBrief, hubRepos, briefRepo, turnText } from './workflow-lib.mjs';

const ev = await readEvent();
const s = load(ev.session_id);
const cfg = config();
const BRIEF = briefFile(ev.session_id);
const tool = ev.tool_name || '';
const input = ev.tool_input || {};
const target = rel(input.file_path || input.notebook_path || '');

// A brief or handoff Claude is about to write into a state folder (this repo's, or a child repo's in a folder of
// repos): that folder gets its .gitignore first, so the person's notes never reach git.
{ const m = /^(?:(.*)\/)?\.claude\/state(?:\/|$)/.exec(target); if (m && !target.startsWith('..')) try { ensureStateDir(path.join(root(), m[1] || '', '.claude', 'state')); } catch {} }

const askMsg = (p, why) => `${p} is off limits for this job (${why}), so this change is blocked.\n` +
  `Ask ${cfg.person} in one line whether to change it, and keep working on the rest without it. ` +
  `Only if they say yes, add the path to a "May change:" line in ${BRIEF} and go on. ` +
  `If nobody can answer (a run with no one there), deliver without it and put the change you'd want under "Not checked:".`;
const block = msg => { save(ev.session_id, s); process.stderr.write(msg + '\n'); process.exit(2); };
const done = () => { save(ev.session_id, s); process.exit(0); };
if (briefGateOff() && s.brief === 'none') s.brief = 'approved';
// New work got the vision pass (prompt-router sets s.vision): the brief must open with it before any change.
const VISION_SECTION = /^\s*[-*]?\s*(#+\s*)?\**\s*vision\s*(→|->)/im;
// A brief that was only attempted counts as missing: the brief state is set before the write runs, and the write can
// still be refused (writes under .claude/ are protected; a headless run can't make them). It happened on the first
// live run. OWN 2026-12-17. When there is no brief file, a "Vision →" shown in chat this turn is enough.
const visionMissing = () => {
  if (!s.vision || s.quick || !canWork(s, cfg)) return false;
  const b = readBrief(ev.session_id);
  if (/^\s*small:/i.test(b) || VISION_SECTION.test(b)) return false;
  return b.trim() ? true : !VISION_SECTION.test(turnText(ev.transcript_path));
};
const visionAsk = what => `The brief in ${BRIEF} has no "Vision →" section, so ${what} is blocked. This is new work: do the vision pass the prompt asked for (pstack sharpen, then reframe for the words), write "Vision →" as the brief's first section, show it in a few lines, then carry on. If writing the brief file is refused, show the brief with its "Vision →" line in chat this turn instead. If it really is a tiny change, write a "Small:" brief instead.`;

if (tool === 'Bash' || tool === 'PowerShell') {
  const cmd = String(input.command || '');
  const mutates = /\b(git\s+(commit|push|merge|rebase|reset|cherry-pick|stash\s+pop|checkout|switch|pull|clone|apply|am|restore|clean|tag|branch\s+-[dDmM])|gh\s+(pr\s+(create|merge|checkout|close|edit|ready|review)|issue\s+(create|close|edit)|release|repo\s+(create|delete))|(npm|pnpm|yarn|bun)\s+(i|install|uninstall|add|remove|ci|update|publish)\b|pip3?\s+install|uv\s+(add|pip\s+install)|install\.m?js\b.*--yes|install\.(sh|ps1)|sed\s+-i|Set-Content|Add-Content|Out-File|New-Item|Copy-Item|Move-Item|Remove-Item|\b(rm|rmdir|del|cp|mv)\s)/i.test(cmd) || /(^|[^>&2])>{1,2}\s*[\w./\\-]+/.test(cmd.replace(/2>&1|>\s*\/dev\/null|>\s*nul/gi, ''));
  if (mutates && !canWork(s, cfg) && s.brief !== 'small') block(`No brief yet, so this command is blocked: ${cmd.slice(0, 120)}\n${briefAsk(cfg)} Read-only commands are fine.`);
  if (mutates && visionMissing()) block(visionAsk(`this command (${cmd.slice(0, 80)})`));
  // A command that writes (a redirect, sed -i, node -e / python -c writing a file) to an ask-first path.
  const writes = mutates || /writeFileSync|appendFileSync|write_text|\.write\(|open\([^)]*,\s*['"][wa]/.test(cmd);
  if (writes) {
    const brief = readBrief(ev.session_id);
    for (const tok of cmd.match(/[\w.~\\/:-]+\.\w{1,5}\b/g) || []) {
      const p = rel(tok.replace(/\\/g, '/'));
      const why = !p.startsWith('..') && offLimits(p, cfg, brief);
      if (why) block(askMsg(p, why));
    }
  }
  if (mutates) s.edits = (s.edits || 0) + 1;
  done();
}

if (isBriefPath(target)) {
  if (target === '.claude/state/brief.md') s.sharedBrief = true;
  if (s.quick) done();
  const body = String(input.content ?? input.new_string ?? '');
  if (s.brief === 'none' && /^\s*small:/i.test(body)) { s.brief = 'small'; s.smallFiles = []; done(); }
  if (s.brief !== 'small') { s.brief = 'shown'; s.showBrief = 'pending'; } // the done gate checks it reached the chat
  done();
}
// A session started in a folder of repos (a projects folder): the work belongs in one repo, named in the brief.
const hub = hubRepos();
const child = hub.length ? target.split('/')[0] : '';
if (hub.length && hub.includes(child)) {
  const inner = target.slice(child.length + 1);
  if (inner === cfg.handoffFile || inner.startsWith(HANDOFF_DIR + '/')) { s.handoffWritten = true; done(); }
  if (inner.startsWith('.claude/state/')) done();
  if (s.brief !== 'none' && !s.quick) {
    const repo = briefRepo(readBrief(ev.session_id));
    if (!repo) block(`This session started in the projects folder, which holds ${hub.length} repos. Before editing ${target}, add a line "Repo: ${child}" to the brief (or the repo this job is really about), and keep this job's work, brief and handoff in that repo (handoffs: ${child}/${HANDOFF_DIR}/<job>.md). If another session is working in ${child}, use a worktree: git -C ${child} worktree add ../${child}-<job> -b claude/<job>.`);
    if (repo !== child && !repo.startsWith(child + '-')) block(askMsg(target, `this job's brief says Repo: ${repo}, and ${child} is a different repo`));
  }
}
if (target === cfg.handoffFile || target.startsWith(HANDOFF_DIR + '/')) { s.handoffWritten = true; done(); } // before the state/ skip: job handoffs live under it
if (target.startsWith('.claude/state/')) done();
if (target.startsWith('..') || target.includes('.claude/projects/') ) done(); // memory or files outside the repo
{ const why = offLimits(target, cfg, readBrief(ev.session_id)); if (why) block(askMsg(target, why)); }
if (s.brief === 'small') {
  s.smallFiles = [...new Set([...(s.smallFiles || []), target])];
  if (s.smallFiles.length > cfg.smallFiles) {
    s.brief = 'none';
    block(`This is bigger than a small change (${s.smallFiles.length} files), so editing ${target} is blocked.\n${briefAsk(cfg)}`);
  }
  s.edits = (s.edits || 0) + 1;
  done();
}
if (!canWork(s, cfg)) block(`No brief yet, so editing ${target} is blocked.\n${briefAsk(cfg)} (They can start a message with "quick:" to skip briefs for small fixes.)`);
if (visionMissing()) block(visionAsk(`editing ${target}`));
s.edits = (s.edits || 0) + 1;
done();
