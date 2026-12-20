#!/usr/bin/env node
// Installs DoneWell for the user, so every repo (new ones too) gets it:
// auto-brief before work, a small-change lane, "Checked:" before done, handoffs, Opus at high effort,
// plus the kit itself (~/.claude/donewell/kit) and the skills that use it (new-repo, repo-check, rules-from-notes, blender-look).
//
//   node install.mjs                    dry run: show what would change, change nothing
//   node install.mjs --yes              install (backs up ~/.claude/settings.json first)
//   node install.mjs --yes --uninstall  take the hooks, the kit, the skills and the CLAUDE.md block out again
//   node install.mjs --partner [--name Sam] [--owners sam-gh,sams-team] [--yes]
//                                       the shared version for someone else: same hooks, model and effort, the kit
//                                       and skills without the kit owner's own notes (partner/ overlays them, partner/DROP
//                                       leaves pieces out), and their own name in what the hooks say.
//
// Safe to run again after pulling: it replaces its own pieces and leaves everything else alone.
// It also replaces an older claude-setup install (same hook folder, old CLAUDE.md block).
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

const here = path.dirname(fileURLToPath(import.meta.url));
const home = process.env.CLAUDE_SETUP_HOME || os.homedir();
const claude = path.join(home, '.claude');
const hookDir = path.join(claude, 'hooks', 'workflow');
const uninstall = process.argv.includes('--uninstall');
// Changing ~/.claude is the person's call: without --yes this is always a dry run, to show them first.
const dry = process.argv.includes('--dry-run') || !process.argv.includes('--yes');
const arg = name => { const i = process.argv.indexOf(name); return i > 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : null; };
// Partner install: --partner, or a PARTNER file next to this script (a clean copy made by export-partner.mjs).
const partnerDir = path.join(here, 'partner');
// Only a PARTNER file counts: on a case-insensitive disk (Windows, macOS) the partner/ folder matches that name too.
const partner = process.argv.includes('--partner') || !!fs.statSync(path.join(here, 'PARTNER'), { throwIfNoEntry: false })?.isFile();
const drops = partner ? (readText(path.join(partnerDir, 'DROP')) ?? '').split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#')) : [];
const dropped = rel => drops.some(d => rel === d || rel.startsWith(d + '/'));
// One file's source: its partner version when there is one, else the file itself.
const src = rel => partner && fs.existsSync(path.join(partnerDir, rel)) ? path.join(partnerDir, rel) : path.join(here, rel);
function readText(file) { try { return fs.readFileSync(file, 'utf8'); } catch { return null; } }
const MARK_START = '<!-- donewell:start (managed by donewell/install.mjs) -->';
const MARK_END = '<!-- donewell:end -->';
// The block the older claude-setup installer wrote; taken out so there is only one.
const OLD_BLOCK = /<!-- claude-setup:start[^\n]*-->[\s\S]*?<!-- claude-setup:end -->\n?/;
const kitHome = path.join(claude, 'donewell');
// Before the rename the kit lived in ~/.claude/repo-maker with a repo-maker block in CLAUDE.md. The owner's install
// moves over always. A shared install moves over only when the old folder was a shared one (it has a profile.json):
// any other repo-maker folder is the kit owner's own install, so a shared install leaves it alone.
const oldKitHome = path.join(claude, 'repo-maker');
const oldShared = fs.existsSync(oldKitHome) && (!partner || fs.existsSync(path.join(oldKitHome, 'profile.json')));
const OLD_KIT_BLOCK = /<!-- repo-maker:start[^\n]*-->[\s\S]*?<!-- repo-maker:end -->\n?/;
const skillNames = fs.readdirSync(path.join(here, 'skills'), { withFileTypes: true }).filter(d => d.isDirectory() && !dropped(`skills/${d.name}`)).map(d => d.name);
const OURS = /hooks[\\/]workflow[\\/]/;
const HOOKS = [
  ['UserPromptSubmit', null, 'prompt-router.mjs'],
  ['PreToolUse', 'Edit|Write|MultiEdit|NotebookEdit|Bash|PowerShell', 'brief-gate.mjs'],
  ['Stop', null, 'done-gate.mjs'],
  ['SessionStart', 'startup|clear|compact', 'session-brief.mjs'],
];

const log = [];
const say = s => log.push(s);
const write = (file, text) => { say(`write ${file}`); if (!dry) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); } };
const read = file => { try { return fs.readFileSync(file, 'utf8'); } catch { return null; } };

// settings.json: our hook entries are found by their path, so a rerun replaces them instead of adding twice.
// The plugins the kit turns on everywhere: pstack (/sharpen, /correct, playbooks the brief hook reads),
// context7 (current library docs) and Matt Pocock's skills.
const MARKETPLACES = {
  'cursor-plugins': 'cursor/plugins',
  'claude-plugins-official': 'anthropics/claude-plugins-official',
  mattpocock: 'mattpocock/skills',
};
const PLUGINS = ['pstack@cursor-plugins', 'context7@claude-plugins-official', 'mattpocock-skills@mattpocock'];
// The vision pass and skill routing read pstack's SKILL.md files, the kit and the kit skills, all outside the repo.
// Without these, every new job asks for permission to read them (and a headless run is refused, then builds blind).
const READS = ['Read(~/.claude/plugins/**)', 'Read(~/.claude/donewell/**)', 'Read(~/.claude/skills/**)'];
const settingsFile = path.join(claude, 'settings.json');
const before = read(settingsFile);
let settings = {};
try { settings = before ? JSON.parse(before) : {}; } catch { console.error(`${settingsFile} is not valid JSON; fix it first. Nothing changed.`); process.exit(1); }
settings.hooks ??= {};
for (const [event] of HOOKS) {
  const kept = (settings.hooks[event] || []).filter(g => !(g.hooks || []).some(h => OURS.test(h.command || '')));
  if (kept.length) settings.hooks[event] = kept; else delete settings.hooks[event];
}
if (!uninstall) {
  for (const [event, matcher, file] of HOOKS) {
    const command = `node "${path.join(hookDir, file).replace(/\\/g, '/')}" --global`;
    settings.hooks[event] = [...(settings.hooks[event] || []), { ...(matcher ? { matcher } : {}), hooks: [{ type: 'command', command, timeout: 10 }] }];
  }
  if (settings.model !== 'opus' || settings.effortLevel !== 'high') say(`model ${settings.model ?? '(default)'} -> opus, effort ${settings.effortLevel ?? '(default)'} -> high`);
  settings.model = 'opus';
  settings.effortLevel = 'high';
  // Sessions the Claude app starts (desktop Code tab, Remote Control) get the app's own effort pick,
  // which outranks effortLevel. CLAUDE_CODE_EFFORT_LEVEL outranks that pick, so high sticks everywhere.
  if (settings.env?.CLAUDE_CODE_EFFORT_LEVEL !== 'high') say('env CLAUDE_CODE_EFFORT_LEVEL -> high (keeps high effort in sessions the Claude app starts)');
  settings.env = { ...settings.env, CLAUDE_CODE_EFFORT_LEVEL: 'high' };
  // Plugins on in every repo. Claude Code asks once to trust each new marketplace.
  // A plugin someone turned off themselves (false) stays off.
  for (const [name, repo] of Object.entries(MARKETPLACES)) {
    if (settings.extraKnownMarketplaces?.[name]) continue;
    say(`plugin marketplace ${name} (github.com/${repo})`);
    settings.extraKnownMarketplaces = { ...settings.extraKnownMarketplaces, [name]: { source: { source: 'github', repo } } };
  }
  for (const id of PLUGINS) {
    if (settings.enabledPlugins?.[id] !== undefined) continue;
    say(`plugin ${id} -> on`);
    settings.enabledPlugins = { ...settings.enabledPlugins, [id]: true };
  }
  const allow = settings.permissions?.allow || [];
  const missing = READS.filter(r => !allow.includes(r));
  if (missing.length) {
    say(`permissions.allow + ${missing.join(', ')} (the vision pass reads pstack and the kit without asking)`);
    settings.permissions = { ...settings.permissions, allow: [...allow, ...missing] };
  }
} else {
  if (settings.permissions?.allow?.some(r => READS.includes(r))) {
    say('remove the kit\'s read rules from permissions.allow');
    settings.permissions.allow = settings.permissions.allow.filter(r => !READS.includes(r));
    if (!settings.permissions.allow.length) delete settings.permissions.allow;
    if (!Object.keys(settings.permissions).length) delete settings.permissions;
  }
  say('model, effort and plugins left as they are (restore settings.json.bak-* to undo them)');
  if (settings.env?.CLAUDE_CODE_EFFORT_LEVEL === 'high') {
    say('remove env CLAUDE_CODE_EFFORT_LEVEL');
    delete settings.env.CLAUDE_CODE_EFFORT_LEVEL;
    if (!Object.keys(settings.env).length) delete settings.env;
  }
}
if (!Object.keys(settings.hooks).length) delete settings.hooks;
const after = JSON.stringify(settings, null, 2) + '\n';
if (after !== before) {
  if (before) write(`${settingsFile}.bak-${new Date().toISOString().replace(/[:.]/g, '-')}`, before);
  write(settingsFile, after);
}

// Every file under a folder of this repo (relative paths), without tests and without what partner/DROP leaves out.
const filesUnder = rel => fs.readdirSync(path.join(here, rel), { recursive: true, withFileTypes: true })
  .filter(d => d.isFile())
  .map(d => path.relative(here, path.join(d.parentPath ?? d.path, d.name)).replace(/\\/g, '/'))
  .filter(f => !/\.test\.mjs$/.test(f) && !dropped(f));
// A folder copied whole: the old copy goes first, so a file deleted from the kit is deleted there too.
// In a partner install each file comes from its partner version when there is one.
const copyDir = (fromRel, to) => {
  say(`replace ${to}`);
  if (dry) return;
  fs.rmSync(to, { recursive: true, force: true });
  for (const f of filesUnder(fromRel)) {
    const dest = path.join(to, path.relative(fromRel, f));
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src(f), dest);
  }
};
const remove = p => { say(`remove ${p}`); if (!dry) fs.rmSync(p, { recursive: true, force: true }); };

// Skill folders and the agent file sit beside the person's own in ~/.claude. One of theirs with the same name is copied
// to ~/.claude/backups/donewell-<time>/ before it is replaced or removed, so nothing of theirs is lost. A copy this kit
// put there itself (unchanged since: its fingerprint is in ~/.claude/donewell/installed.json) or one that is the same
// as what goes in is replaced as before.
// The backups sit outside skills/ and agents/, so Claude Code never loads a second copy. OWN 2026-12-20
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const backupRoot = path.join(claude, 'backups', `donewell-${stamp}`);
const installedFile = path.join(kitHome, 'installed.json');
let installedBefore = {};
try { installedBefore = JSON.parse(fs.readFileSync(installedFile, 'utf8')).installed || {}; } catch {}
const inClaude = p => path.relative(claude, p).replace(/\\/g, '/');
// A file's or folder's fingerprint: every file name and its bytes.
const fingerprint = p => {
  const h = crypto.createHash('sha256');
  try {
    if (fs.statSync(p).isFile()) h.update(fs.readFileSync(p));
    else for (const f of fs.readdirSync(p, { recursive: true, withFileTypes: true }).filter(d => d.isFile())
      .map(d => path.relative(p, path.join(d.parentPath ?? d.path, d.name)).replace(/\\/g, '/')).sort()) h.update(f + '\0').update(fs.readFileSync(path.join(p, f))).update('\0');
  } catch { return ''; }
  return h.digest('hex');
};
// What goes in: a file name inside the target -> the file it comes from.
const fileMap = fromRel => new Map(filesUnder(fromRel).map(f => [path.relative(fromRel, f).replace(/\\/g, '/'), src(f)]));
const sameAs = (dest, files) => {
  try {
    if (fs.statSync(dest).isFile()) return files.size === 1 && fs.readFileSync(dest).equals(fs.readFileSync([...files.values()][0]));
    const have = fs.readdirSync(dest, { recursive: true, withFileTypes: true }).filter(d => d.isFile())
      .map(d => path.relative(dest, path.join(d.parentPath ?? d.path, d.name)).replace(/\\/g, '/'));
    return have.length === files.size && have.every(f => files.has(f) && fs.readFileSync(path.join(dest, f)).equals(fs.readFileSync(files.get(f))));
  } catch { return false; }
};
const keepTheirs = (dest, files) => {
  if (!fs.existsSync(dest) || installedBefore[inClaude(dest)] === fingerprint(dest) || sameAs(dest, files)) return;
  const to = path.join(backupRoot, inClaude(dest));
  say(`back up ${dest} -> ${to} (not put there by DoneWell)`);
  if (dry) return;
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.cpSync(dest, to, { recursive: true });
};
const agentFile = path.join(claude, 'agents', 'fresh-viewer.md');
const skillDir = name => path.join(claude, 'skills', name);

if (partner && !uninstall) say('partner install: shared kit without the kit owner\'s own notes');
// Hooks, the fresh-viewer agent, every skill folder in skills/, and the kit.
if (uninstall) {
  remove(hookDir);
  remove(kitHome);
  if (oldShared) remove(oldKitHome);
  for (const name of skillNames) { keepTheirs(skillDir(name), fileMap(`skills/${name}`)); remove(skillDir(name)); }
} else {
  for (const f of fs.readdirSync(path.join(here, 'hooks')).filter(f => f.endsWith('.mjs') && !f.includes('.test.'))) write(path.join(hookDir, f), read(path.join(here, 'hooks', f)));
  keepTheirs(agentFile, new Map([['fresh-viewer.md', src('agents/fresh-viewer.md')]]));
  write(agentFile, read(src('agents/fresh-viewer.md')));
  for (const name of skillNames) { keepTheirs(skillDir(name), fileMap(`skills/${name}`)); copyDir(`skills/${name}`, skillDir(name)); }
  copyDir('kit', path.join(kitHome, 'kit'));
  if (oldShared) remove(oldKitHome);
  else if (fs.existsSync(oldKitHome)) say(`left ${oldKitHome} as it is (not a shared install of this kit)`);
  // Where this clone lives, so kit-update and repo-check can find the kit.
  write(path.join(kitHome, 'SOURCE'), here.replace(/\\/g, '/') + '\n');
  // What this kit put in skills/ and agents/, so the next run replaces its own copies without backing them up
  // (a copy someone has edited since no longer matches, and is backed up).
  if (!dry) write(installedFile, JSON.stringify({ installed: Object.fromEntries([agentFile, ...skillNames.map(skillDir)].map(p => [inClaude(p), fingerprint(p)])) }, null, 2) + '\n');
  else say(`write ${installedFile}`);
  // A partner's own name and rule tag, read by the hooks (no profile = the defaults).
  if (partner) {
    let person = arg('--name');
    if (!person) { try { person = execSync('git config --global user.name', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim().split(/\s+/)[0]; } catch {} }
    person ||= 'the dev';
    const tag = person.toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '') || 'DEV';
    const owners = (arg('--owners') ?? '').split(',').map(o => o.trim()).filter(Boolean);
    write(path.join(kitHome, 'profile.json'), JSON.stringify({ person, tag, owners }, null, 2) + '\n');
  } else {
    // The owner's name and rule tag live in owner.json next to this script, which is never exported.
    const own = readText(path.join(here, 'owner.json'));
    if (own) write(path.join(kitHome, 'profile.json'), own);
  }
}

// ~/.claude/CLAUDE.md: one managed block, replaced on every run; the rest of the file is untouched.
const mdFile = path.join(claude, 'CLAUDE.md');
const oldMd = read(mdFile) ?? '';
if (OLD_BLOCK.test(oldMd)) say('take out the old claude-setup block');
let md = oldMd.replace(OLD_BLOCK, '');
if (oldShared && OLD_KIT_BLOCK.test(md)) { say('take out the old repo-maker block (the kit is now DoneWell)'); md = md.replace(OLD_KIT_BLOCK, ''); }
const block = uninstall ? '' : `${MARK_START}\n${read(src('CLAUDE.global.md')).trim()}\n${MARK_END}\n`;
const re = new RegExp(`${MARK_START.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[\\s\\S]*?${MARK_END}\\n?`);
const nextMd = re.test(md) ? md.replace(re, block) : (block ? (md ? md.replace(/\n*$/, '\n\n') : '') + block : md);
if (nextMd !== oldMd) write(mdFile, uninstall ? nextMd.replace(/\n+$/, '\n') : nextMd);

console.log((dry ? 'Dry run, nothing changed. Would:\n' : 'Done:\n') + log.map(l => '  ' + l).join('\n'));
if (dry) console.log(partner
  ? `Look it over. When you're happy with it, run it again with --yes added${uninstall ? ' (and --uninstall)' : ''}.`
  : `Look it over. Only when you're happy with it, run it again with --yes${uninstall ? ' --uninstall' : ''}.`);
if (!dry && !uninstall) console.log('Hooks load when a session starts, so this session is not gated. Start a new Claude Code session in any repo to use it. Tiny changes ("make the button blue") go straight through; anything bigger gets a short brief shown first, then Claude starts (no "go" needed).');
