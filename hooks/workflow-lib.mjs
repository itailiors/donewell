// Shared helpers for the workflow hooks (brief gate, done gate, session brief).
// State lives in .claude/state/ (gitignored), one JSON file per Claude session.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// A session in a git worktree (the Claude app's .claude/worktrees/<name>) gets CLAUDE_PROJECT_DIR = the main
// checkout, but it may only write inside its worktree. readEvent() sets this from the event's cwd so state,
// the brief and workflow.json are the worktree's own.
let sessionRoot = null;
export const root = () => sessionRoot || process.env.CLAUDE_PROJECT_DIR || process.cwd();

// The linked worktree of `project` that holds `cwd`, or null. A worktree's .git is a file
// "gitdir: <main>/.git/worktrees/<name>"; only worktrees of this project count.
export function worktreeOf(cwd, project) {
  if (!cwd || !project) return null;
  const mainGit = path.resolve(project, '.git');
  for (let dir = path.resolve(cwd); ; dir = path.dirname(dir)) {
    const git = path.join(dir, '.git');
    let stat = null;
    try { stat = fs.statSync(git); } catch {}
    if (stat?.isDirectory()) return null; // reached a normal checkout first
    if (stat?.isFile()) {
      const m = /^gitdir:\s*(.+)$/m.exec(fs.readFileSync(git, 'utf8'));
      if (!m) return null;
      const gitdir = path.resolve(dir, m[1].trim());
      const inside = path.relative(path.join(mainGit, 'worktrees'), gitdir);
      return inside && !inside.startsWith('..') && !path.isAbsolute(inside) ? dir : null;
    }
    if (path.dirname(dir) === dir) return null;
  }
}
export const stateDir = () => path.join(root(), '.claude', 'state');
// The state folder holds briefs, handoffs and the person's own words (corrections.jsonl), so it never goes into git:
// it gets its own .gitignore the moment it is made, in any repo, whatever the repo's own .gitignore says.
// Files git already tracks there stay tracked. OWN 2026-12-20 (safety check before DoneWell went public)
export const STATE_IGNORE = "# DoneWell's session state (briefs, handoffs, notes): kept out of git.\n*\n";
export function ensureStateDir(dir = stateDir()) {
  fs.mkdirSync(dir, { recursive: true });
  const ignore = path.join(dir, '.gitignore');
  try { if (!fs.existsSync(ignore)) fs.writeFileSync(ignore, STATE_IGNORE); } catch {}
  return dir;
}
export const BRIEF = '.claude/state/brief.md'; // older, shared by every session in the folder; still accepted
// Each session has its own brief, so two sessions in one folder never overwrite each other's.
const sid = id => String(id || 'unknown').replace(/[^\w-]/g, '');
export const briefFile = id => `.claude/state/briefs/${sid(id)}.md`;
export const isBriefPath = p => /^\.claude\/state\/(brief\.md|briefs\/[\w-]+\.md)$/.test(p);
// Handoffs, one file per job (not one per folder), so a /clear picks up its own job and not a neighbour's.
export const HANDOFF_DIR = '.claude/state/handoffs';
// Messages that reach UserPromptSubmit but were not typed by the person: helper and task reports, notices.
export const notFromPerson = p => /^\s*(<(task-notification|agent-message|system-reminder|local-command|command-|bash-|user-memory)|\[(Subagent|Request interrupted)|Caveat: The messages below)/i.test(p);
// Cloud sessions (app threads, routines) are briefed by their caller, and CI-style runs set
// CLAUDE_WORKFLOW_GATES=off: no "go" can come there, so the brief gate stands aside. The done gate stays on.
export const briefGateOff = () => process.env.CLAUDE_WORKFLOW_GATES === 'off' || process.env.CLAUDE_CODE_REMOTE === 'true';

// The brief is written; in the default mode that is enough to start work.
export const canWork = (s, cfg) => s.brief === 'approved' || (s.brief === 'shown' && !cfg.waitForGo);
// What a blocked edit is told to do.
export const briefAsk = cfg => cfg.waitForGo
  ? `Write the brief to ${BRIEF}, show it to ${cfg.person} in under 12 lines and wait for "go".`
  : `Write the brief to ${BRIEF} first and show it to ${cfg.person} in a few lines, then carry on (no "go" needed).`;

// Paths the session must ask about before changing. Globs: * stays inside a folder, ** crosses folders,
// a leading ! excludes. From workflow.json "askFirst" ([{ what, paths }]) and the brief's own "Off limits:" line;
// the brief's "May change:" line (written only when the person said so) lets a path through.
export function globRe(g) {
  const re = g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*\/?/g, '\u0000').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]').replace(/\u0000/g, '.*');
  return new RegExp('^' + re + '$');
}
export const matches = (p, globs) => {
  const inc = globs.filter(g => !g.startsWith('!')), exc = globs.filter(g => g.startsWith('!')).map(g => g.slice(1));
  return inc.some(g => globRe(g).test(p)) && !exc.some(g => globRe(g).test(p));
};
const lineList = (text, label) => ((text.match(new RegExp(`^\\s*[-*]?\\s*\\**${label}\\**\\s*[:=]\\s*(.+)$`, 'im')) || [])[1] || '')
  .split(/[,;]\s*|\s+(?=[\w.!*][\w.*/-]*\/)/).map(x => x.trim().replace(/^`|`$/g, '')).filter(x => /[/*]/.test(x) || /\.\w+$/.test(x));
// The shared .claude/state/brief.md counts only for the session that wrote it this time: an old one left by
// last night's job must not become a new session's brief (it did once).
export function readBrief(id) {
  const files = load(id).sharedBrief ? [briefFile(id), BRIEF] : [briefFile(id)];
  for (const f of files) { try { return fs.readFileSync(path.join(root(), f), 'utf8'); } catch {} }
  return '';
}

// The branch this folder is on ('' outside git or on a detached HEAD).
export function currentBranch(dir = root()) {
  try { const b = execSync('git rev-parse --abbrev-ref HEAD', { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); return b === 'HEAD' ? '' : b; } catch { return ''; }
}
// A handoff's "Branch:" line ('' when it has none; older handoffs don't).
export const handoffBranch = text => ((text.match(/^\s*[-*]?\s*\**branch\**\s*:\s*`?([^`\s]+)`?/im) || [])[1] || '');
// A folder that holds several repos side by side (e.g. a projects folder): the names of its child repos, or [].
export function hubRepos(dir = root()) {
  let names = [];
  // A child counts when it is a repo, or holds one right inside it (e.g. MyGame/MyGame).
  const isRepo = p => fs.existsSync(path.join(p, '.git'));
  const holdsRepo = p => { try { return fs.readdirSync(p, { withFileTypes: true }).some(d => d.isDirectory() && !d.name.startsWith('.') && isRepo(path.join(p, d.name))); } catch { return false; } };
  try { names = fs.readdirSync(dir, { withFileTypes: true }).filter(d => d.isDirectory() && !d.name.startsWith('.') && (isRepo(path.join(dir, d.name)) || holdsRepo(path.join(dir, d.name)))).map(d => d.name); } catch {}
  return names.length >= 2 ? names.sort() : [];
}
// The "Repo:" line of a brief written in a hub folder.
export const briefRepo = text => ((text.match(/^\s*[-*]?\s*\**repo\**\s*:\s*`?([^`\s,]+)`?/im) || [])[1] || '').replace(/\/+$/, '');
// The rule a path breaks, or null. Exclusions inside one askFirst entry only apply to that entry.
export function offLimits(p, cfg, brief) {
  if (lineList(brief, 'may change').some(g => matches(p, [g]))) return null;
  const own = lineList(brief, 'off limits');
  if (own.length && matches(p, own)) return 'the brief\'s "Off limits" line';
  for (const a of cfg.askFirst || []) if (matches(p, a.paths || [])) return a.what || 'this repo\'s ask-first list';
  return null;
}
// The brief's "Done =" test, if it has one.
export const doneTest = brief => ((brief.match(/^\s*[-*]?\s*\**done\s*=\**\s*(.+)$/im) || [])[1] || '').trim();
// A reply line that reports on the Done test ("Done = met on draft8.mp4", "Done = not run: ...").
export const DONE_REPORTED = /done\s*=\s*\**\s*(met|not met|not run|partly met)\b/i;

export const isGlobal = () => process.argv.includes('--global');
// Run as the DoneWell plugin (hooks/hooks.json passes --plugin) rather than from an install.mjs copy.
export const isPlugin = () => process.argv.includes('--plugin');
// Where the kit's files are: next to these hooks for the plugin, ~/.claude/donewell/kit for an install.
export const kitDir = () => isPlugin() ? path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'kit') : path.join(os.homedir(), '.claude', 'donewell', 'kit');
// The kit folder as Claude is told it: the real path for the plugin, the short one for an install.
export const kitShown = () => isPlugin() ? kitDir().replace(/\\/g, '/') : '~/.claude/donewell/kit';
export async function readEvent() {
  let raw = '';
  for await (const c of process.stdin) raw += c;
  let ev = {};
  try { ev = JSON.parse(raw || '{}'); } catch {}
  sessionRoot = worktreeOf(ev.cwd, process.env.CLAUDE_PROJECT_DIR || process.cwd());
  // Installed for the user (~/.claude/hooks/workflow, run with --global): stand aside where a repo ships
  // its own copy, and outside a git repo (a chat in the home folder needs no brief). A folder of repos
  // (a projects folder) counts even when it isn't a repo itself, so jobs started there land in the right repo.
  // The plugin steps aside where install.mjs has put its own copy of these hooks, so nothing runs twice.
  if (isPlugin() && fs.existsSync(path.join(os.homedir(), '.claude', 'hooks', 'workflow', 'workflow-lib.mjs'))) process.exit(0);
  if (isGlobal() && (fs.existsSync(path.join(root(), '.claude', 'hooks', 'prompt-router.mjs')) || (!fs.existsSync(path.join(root(), '.git')) && !hubRepos().length))) process.exit(0);
  return ev;
}

// A repo with no .claude/workflow.json still gets checks: found from what the repo has.
export function detectChecks(dir = root()) {
  const has = f => fs.existsSync(path.join(dir, f));
  const checks = [];
  let pkg = null;
  try { pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')); } catch {}
  if (pkg) {
    const scripts = pkg.scripts || {};
    const run = has('pnpm-lock.yaml') ? 'pnpm' : has('yarn.lock') ? 'yarn' : 'npm run';
    if (scripts.ci) checks.push(`\`${run} ci\``);
    else {
      const found = ['typecheck', 'lint', 'test', 'build'].filter(k => scripts[k]);
      if (found.length) checks.push(found.map(k => `\`${run} ${k}\``).join(', then '));
    }
    const deps = { ...pkg.dependencies, ...pkg.devDependencies };
    if (['react', 'vue', 'svelte', 'vite', 'next', 'phaser', 'pixi.js', 'three'].some(d => deps[d]))
      checks.push('Open the changed screen and take screenshots at 390 px and 1280 px wide (Playwright), then look at them: does it read at a glance, and does it look made by hand rather than generic?');
  }
  if (has('pyproject.toml') || has('pytest.ini') || has('requirements.txt')) checks.push('`python -m pytest` (or the test command the README gives)');
  if (has('Cargo.toml')) checks.push('`cargo test`');
  if (has('go.mod')) checks.push('`go test ./...`');
  if (has('ProjectSettings/ProjectVersion.txt')) checks.push('Unity: run the EditMode tests if the repo has them; say exactly what to try in Play Mode and what it should feel like');
  if (!checks.length) checks.push('Run whatever proves the change works (tests, build, the app itself) and look at the result yourself');
  return checks;
}

// A partner install (install.mjs --partner) writes ~/.claude/donewell/profile.json with the person's own name and
// rule tag. Only the user-level copy (--global) reads it. The plugin reads the same file if it exists, and otherwise
// takes the first word of the git user name; with neither the defaults stay as they were.
export function profile() {
  if (!isGlobal()) return {};
  // ~/.claude/donewell since the rename; ~/.claude/repo-maker for an install from before it.
  const base = isPlugin() ? path.join(os.homedir(), '.claude') : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
  for (const dir of ['donewell', 'repo-maker']) { try { return JSON.parse(fs.readFileSync(path.join(base, dir, 'profile.json'), 'utf8')); } catch {} }
  if (isPlugin()) {
    let person = '';
    try { person = execSync('git config --global user.name', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 2000 }).trim().split(/\s+/)[0]; } catch {}
    const tag = person.toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (person && tag) return { person, tag };
  }
  return {};
}

export function config() {
  const me = profile();
  const defaults = {
    handoffFile: 'docs/HANDOFF.md',
    handoffAtTokens: 150000,
    rulesFile: 'CLAUDE.md',
    checks: null,
    judge: [],
    person: me.person || 'the dev',
    // The source tag a correction's rule gets ("DEV 2026-12-16").
    tag: me.tag || 'DEV',
    smallFiles: 3,
    // false (default): Claude writes and shows the brief, then starts at once. true: it waits for "go".
    waitForGo: false,
    // [{ what: "the shared video engines", paths: ["engine/**", "!engine/episodes/**"] }]: ask before changing.
    askFirst: [],
  };
  let cfg = defaults;
  try { cfg = { ...defaults, ...JSON.parse(fs.readFileSync(path.join(root(), '.claude', 'workflow.json'), 'utf8')) }; } catch {}
  // CLAUDE_WORKFLOW_WAIT_FOR_GO=1 (e.g. in ~/.claude/settings.json "env") brings the wait back everywhere.
  if (process.env.CLAUDE_WORKFLOW_WAIT_FOR_GO === '1') cfg.waitForGo = true;
  if (!cfg.checks) cfg.checks = fs.existsSync(path.join(root(), 'CLAUDE.md'))
    ? ['Run the Definition of done in CLAUDE.md', ...detectChecks()]
    : detectChecks();
  if (cfg.handoffFile.includes('<user>')) {
    let user = 'me';
    try { user = execSync('git config user.name', { cwd: root(), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim().toLowerCase() || user; } catch {}
    cfg.handoffFile = cfg.handoffFile.replace('<user>', user);
  }
  return cfg;
}

const file = id => path.join(stateDir(), `session-${sid(id)}.json`);
export function load(id) {
  try { return JSON.parse(fs.readFileSync(file(id), 'utf8')); }
  catch { return { brief: 'none', edits: 0, checkedAtEdits: 0, handoffNudged: false }; }
}
export function save(id, s) {
  ensureStateDir();
  fs.writeFileSync(file(id), JSON.stringify(s));
}

export const rel = p => path.relative(root(), path.resolve(root(), p || '')).replace(/\\/g, '/');

export function context(event, text) {
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: event, additionalContext: text } }));
}

// Everything the assistant wrote since the person's last message (a turn can hold several texts between tool calls).
export function turnText(transcriptPath) {
  const parts = [];
  try {
    const lines = fs.readFileSync(transcriptPath, 'utf8').trim().split('\n');
    for (let i = lines.length - 1; i >= 0; i--) {
      let e; try { e = JSON.parse(lines[i]); } catch { continue; }
      const c = e.message?.content;
      if (e.type === 'user') {
        const text = typeof c === 'string' ? c : Array.isArray(c) ? c.filter(x => x.type === 'text').map(x => x.text).join('\n') : '';
        if (text && !notFromPerson(text)) break; // the person's message: the turn starts here
        continue;
      }
      if (e.type === 'assistant' && Array.isArray(c)) parts.unshift(c.filter(x => x.type === 'text').map(x => x.text).join('\n'));
    }
  } catch {}
  return parts.join('\n');
}

// Last assistant text and context size, read from the session transcript.
export function lastTurn(transcriptPath) {
  let text = '', tokens = 0;
  try {
    const lines = fs.readFileSync(transcriptPath, 'utf8').trim().split('\n');
    for (let i = lines.length - 1; i >= 0 && (!text || !tokens); i--) {
      let e; try { e = JSON.parse(lines[i]); } catch { continue; }
      const m = e.message;
      if (e.type !== 'assistant' || !m) continue;
      if (!tokens && m.usage) {
        const u = m.usage;
        tokens = (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0);
      }
      if (!text && Array.isArray(m.content)) text = m.content.filter(c => c.type === 'text').map(c => c.text).join('\n');
    }
  } catch {}
  return { text, tokens };
}

// ---- Proof of a run: what actually ran after the last change, read from the transcript (not from the reply). ----
// A Reddit reader's point (2026-12-20): "Checked: tests pass" is just another sentence Claude writes. So the done gate
// also reads this turn's tool calls: a test, build or render has to have run after the last code change, and passed.

// The tool calls of the current turn (since the person's last message), in order, each with its result.
export function turnTools(transcriptPath) {
  const entries = [];
  try {
    const lines = fs.readFileSync(transcriptPath, 'utf8').trim().split('\n');
    for (let i = lines.length - 1; i >= 0; i--) {
      let e; try { e = JSON.parse(lines[i]); } catch { continue; }
      if (e.isSidechain) continue;
      const c = e.message?.content;
      if (e.type === 'user') {
        const text = typeof c === 'string' ? c : Array.isArray(c) ? c.filter(x => x.type === 'text').map(x => x.text).join('\n') : '';
        if (text && !notFromPerson(text)) break;
      }
      entries.unshift(e);
    }
  } catch {}
  const results = new Map();
  for (const e of entries) if (e.type === 'user' && Array.isArray(e.message?.content))
    for (const r of e.message.content) if (r.type === 'tool_result') results.set(r.tool_use_id, r);
  const calls = [];
  for (const e of entries) if (e.type === 'assistant' && Array.isArray(e.message?.content))
    for (const u of e.message.content) if (u.type === 'tool_use') {
      const r = results.get(u.id);
      const out = !r ? '' : typeof r.content === 'string' ? r.content : Array.isArray(r.content) ? r.content.map(x => x.text || '').join('\n') : '';
      calls.push({ name: u.name, input: u.input || {}, result: r ? { error: !!r.is_error, out } : null });
    }
  return calls;
}

const DOC_FILE = /(\.(md|mdx|markdown|txt|rst|adoc)$|(^|\/)(docs?|\.claude)\/|(^|\/)(LICENSE|CHANGELOG|README)[^/]*$)/i;
// A shell command that runs tests, a build, a type check, a render or the program itself: something that shows the change works.
export const CHECK_CMD = /\b((npm|pnpm|yarn|bun)\s+(run\s+)?(test|tests|build|ci|typecheck|type-check|check|lint|e2e|verify)\b|npx\s+(vitest|jest|playwright|tsc|eslint|mocha|ava|remotion)\b|node\s+--test\b|node\s+\S*(test|spec)\S*\.[cm]?[jt]s\b|\b(vitest|jest|mocha|pytest|tsc|ctest)\b|playwright\s+(test|screenshot)|python3?\s+-m\s+(pytest|unittest)|cargo\s+(test|build|check|clippy|run)|go\s+(test|build|vet|run)\b|dotnet\s+(test|build)|(gradlew?|mvn)\b[^|&;]*\b(test|build|check|verify)|\bmake\b|-runTests\b|blender\b[^|&;]*\s(-b|--background)\b|remotion\s+(render|still)|ffprobe\b|(npm|pnpm|yarn|bun)\s+run\s+[\w:-]+|\b(node|python3?|py|bun|deno|tsx|ts-node|uv\s+run)\s+(?!-[ec]\b)[\w./\\-]+\.(m?[jt]s|cjs|py)\b)/i;
// A shell command that changes files (the brief gate's list, minus git, installs and other state that isn't code).
const WRITES_CMD = /(\bsed\s+-i|\bperl\s+-pi|Set-Content|Add-Content|Out-File|New-Item|Copy-Item|Move-Item|Remove-Item|\b(rm|cp|mv|patch)\s|git\s+(apply|am|checkout\s+\S+\s+--|restore)\b|writeFileSync|write_text|open\([^)]*,\s*['"][wa])/i;
const writesFile = cmd => WRITES_CMD.test(cmd) || /(^|[^>&2])>{1,2}\s*[\w./\\-]+/.test(cmd.replace(/2>&1|>\s*\/dev\/null|>\s*nul/gi, ''));
const fileTokens = cmd => (cmd.match(/[\w.~\\/:-]+\.\w{1,6}\b/g) || []).map(t => t.replace(/\\/g, '/'));
// A run that failed: a non-zero exit (Claude Code starts the result with "Exit code N"), or a failing test summary
// printed by a run whose exit code was hidden (for example piped into tail).
const FAILED_OUT = /^(error:\s*)?exit code [1-9]|\b[1-9]\d* (failed|failing|failures?|errors?)\b|^# fail [1-9]|^not ok \d|test result: FAILED|^FAILED\b|^FAIL\b|\bBUILD FAILED\b|error TS\d+/im;
export const runFailed = r => !!r && (r.error || FAILED_OUT.test(r.out));
// A call that never really ran: refused, timed out, interrupted, sent to the background, or no result yet.
const didRun = r => !!r && !/^\s*command running in (the )?background/i.test(r.out) && (!r.error || /^\s*(error:\s*)?exit code \d/i.test(r.out));

// What this turn shows: { code: files changed that aren't docs, ran: checks run after the last change, last: the last one }.
export function proofOfRun(transcriptPath, known = []) {
  const calls = turnTools(transcriptPath);
  const changed = [];
  let lastChange = -1;
  const ran = [];
  calls.forEach((c, i) => {
    const file = String(c.input.file_path || c.input.notebook_path || '');
    if (['Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(c.name) && file) {
      const f = rel(file);
      if (!f.startsWith('.claude/state/') && !DOC_FILE.test(f)) { changed.push(f); lastChange = i; }
      return;
    }
    if (c.name !== 'Bash' && c.name !== 'PowerShell') return;
    const cmd = String(c.input.command || '');
    const bare = cmd.replace(/"[^"]*"|'[^']*'/g, '""'); // a commit message that says "tests pass" runs nothing
    const isCheck = CHECK_CMD.test(bare) || known.some(k => k && bare.includes(k));
    if (writesFile(bare) && !isCheck) {
      const files = fileTokens(cmd).filter(f => !DOC_FILE.test(f) && !f.includes('.claude/state/'));
      if (files.length) { changed.push(...files); lastChange = i; }
    }
    if (isCheck && didRun(c.result)) ran.push({ i, cmd, result: c.result });
  });
  const after = ran.filter(r => r.i > lastChange);
  return { code: [...new Set(changed)], ran: after, last: after[after.length - 1] || null, before: ran.length - after.length };
}
// The commands this repo is known to be checked with: backticked commands in the checks list and the brief's
// Check / Done = lines, plus workflow.json "checkCommands".
export function knownChecks(cfg, brief = '') {
  const lines = [...(cfg.checks || []), ...brief.split('\n').filter(l => /^\s*[-*]?\s*\**(check|done\s*=)/i.test(l))];
  const cmds = lines.flatMap(l => [...l.matchAll(/`([^`]+)`/g)].map(m => m[1].trim()));
  return [...new Set([...cmds.filter(c => /\s|^\.{0,2}\//.test(c) || CHECK_CMD.test(c)), ...(cfg.checkCommands || [])])];
}
// The line that shows why a run failed, for the message.
export const failLine = r => {
  const lines = (r?.out || '').split('\n').map(l => l.trim()).filter(Boolean);
  const hit = lines.find(l => FAILED_OUT.test(l) && !/^(error:\s*)?exit code/i.test(l)) || lines[0] || 'it failed';
  return hit.slice(0, 120);
};
