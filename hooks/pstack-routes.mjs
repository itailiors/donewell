// Which pstack skill runs when, so nobody has to remember to type one. One row per skill in pstack 0.15.51.
// pstack skills can't be started with the Skill tool (disable-model-invocation); in Claude Code the way to run one
// is to Read its SKILL.md and follow it (pstack docs/harness/claude-code.md).
//   by 'router'      : the prompt router names the trigger; Claude reads and follows the skill when it comes up.
//   by 'poteto-mode' : poteto-mode reads it itself when the situation comes up (guidance, nothing extra runs).
//   by 'kit'         : the kit's own tool does this job, so pstack's copy stays off and nothing runs twice.
//   by 'hand'        : only when the person types it (/pstack:<name>).
// kit/pstack-routing.md is the same list for people; a test keeps the two in step.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const r = (skill, by, when, why) => ({ skill, by, when, why });
const p = (name, when, why = 'poteto-mode reads it when this comes up') => r(`principle-${name}`, 'poteto-mode', when, why);

export const ROUTES = [
  // The vision pass: every new piece of work.
  r('sharpen', 'router', 'any new piece of work (the vision pass, before the brief)', 'turns a loose ask into what a top professional would do, so the vision becomes the prompt'),
  r('reframe', 'router', 'any new piece of work (the vision pass, terms only)', 'gives the expert words and neighbouring fields that change what gets built'),
  // Lanes and situations the router names.
  r('poteto-mode', 'router', 'code work, after the brief: the playbook that fits (feature, bug-fix, refactoring, prototype, perf-issue, investigation)', 'its playbooks hold the verification steps; merged with the brief and done gate, not run beside them'),
  r('architect', 'router', 'code that crosses a function boundary or adds a module', 'sketches types and module shape before code locks in the wrong one'),
  r('swarm', 'router', 'many independent pieces, or parallel coverage or exploration', 'fans out workers and returns one report'),
  r('arena', 'router', 'a non-trivial piece with several valid shapes', 'parallel candidates and a cross-judge beat one guess'),
  r('interrogate', 'router', 'a contested design, before it ships', 'adversaries must prove findings by running them; not a second review of every diff (/code-review does that)'),
  r('benchmark-checklist', 'router', 'a number you measured (speed, size, score), before you report it', 'checks the number measured the work and not something else'),
  r('unslop', 'router', 'prose a person reads: docs, guides, kit rules, PR text', 'cuts AI tells; nothing should read as generic or AI-made'),
  r('technical-writing', 'router', 'docs, READMEs, RFCs (PR text keeps the kit template: Before / After / How)', 'one writing standard for docs; the kit template wins for PRs'),
  r('typescript-best-practices', 'router', 'editing .ts or .tsx files', 'its own trigger; cheap to read, catches type slop'),
  r('tdd', 'router', 'a bug with a cheap local test target', 'failing test first when it is cheap; skipped when the test path is unclear'),
  r('blast-radius', 'router', 'a change to a piece many things depend on (an askFirst path, a folder note, a shared engine)', 'finds breakage beyond the diff and proves the one fact it is safe by running code'),
  r('figure-it-out', 'router', 'large, cross-cutting or unattended work that no playbook fits', 'scales rigor to the task and logs decisions'),
  r('how', 'router', 'a question about how code works or where something should live', 'answers from the code, with file pointers'),
  r('why', 'router', 'a question about why something is the way it is', 'cited read of decisions and tradeoffs from history'),
  r('teach', 'router', 'the person asks to really understand a change or subsystem', 'runs how and why and weaves one plain explanation'),
  r('statechart', 'router', 'the repo has a TLA+ or Lean model to check or draw', 'model checking only where a model exists'),
  // Principles: poteto-mode reads the leaf when the situation comes up.
  p('attack-the-premise', 'two fixes sharing one premise failed the same check'),
  p('boundary-discipline', 'wiring validation, error handling or adapters'),
  p('build-the-lever', 'non-trivial edits, migrations or checks: build the tool that does or proves it'),
  p('encode-lessons-in-structure', 'the same instruction or correction a second time', 'same rule as the correction lane (a check first, a rule second); poteto-mode reads it'),
  p('exhaust-the-design-space', 'a new interaction or architecture with no precedent'),
  p('experience-first', 'product, UX or scope tradeoffs'),
  p('explain-the-number', 'before trusting or reporting a measured number'),
  p('fix-root-causes', 'debugging'),
  p('foundational-thinking', 'before writing logic: core types and data shapes'),
  p('guard-the-context-window', 'large outputs, long files, fan-out planning'),
  p('laziness-protocol', 'sizing a diff, or tempted to add layers'),
  p('make-operations-idempotent', 'commands or loops that must survive retries'),
  p('migrate-callers-then-delete-legacy-apis', 'a new internal API while old callers remain'),
  p('minimize-reader-load', 'code that is hard to trace'),
  p('model-the-domain', 'stateful logic, or code that branches a lot'),
  p('never-block-on-the-human', 'tempted to ask "should I" on reversible work', 'same rule as the brief (start without "go"); poteto-mode reads it'),
  p('outcome-oriented-execution', 'planned rewrites and migrations'),
  p('prove-it-works', 'before declaring done', 'same rule as the done gate (Checked / Not checked on the real thing); poteto-mode reads it'),
  p('redesign-from-first-principles', 'a new requirement in an existing design'),
  p('separate-before-serializing-shared-state', 'concurrent writers to one file, branch or key'),
  p('sequence-verifiable-units', 'multi-step work, and how commits stack'),
  p('subtract-before-you-add', 'sequencing an addition or refactor'),
  p('test-behavior-not-implementation', 'writing or keeping a test', 'same rule as the kit (behaviour-first tests); poteto-mode reads it'),
  p('type-system-discipline', 'designing types or signatures'),
  // The kit already does these: pstack's copy stays off.
  r('in-your-own-words', 'kit', 'never by itself', 'the brief\'s Goal line is the restatement; a second one is noise'),
  r('recall', 'kit', 'never by itself', 'session-brief and the job handoffs bring the context back'),
  r('reflect', 'kit', 'never by itself', 'rules-from-notes and kit-update route learnings to rules and checks'),
  r('correct', 'kit', 'never by itself', 'the correction lane and the weekly rules-from-notes turn repeats into checks'),
  r('no-comments', 'kit', 'never by itself', '/code-review is the review pass; Comment Sicko would be a second one'),
  r('show-me-your-work', 'kit', 'never by itself', 'the brief\'s Choices made and the handoff carry the decision trail'),
  // Only when typed.
  r('bro', 'hand', 'typed: /pstack:bro', 'restates the last reply in plain words'),
  r('ketchup', 'hand', 'typed: /pstack:ketchup', 'catch-up after time away; each turn already ends with what to check'),
  r('ketchup-video', 'hand', 'typed: /pstack:ketchup-video', 'the same catch-up as a short video; costly'),
  r('poteto-help', 'hand', 'typed: /pstack:poteto-help', 'help picking a pstack skill'),
  r('setup-pstack', 'hand', 'typed: /pstack:setup-pstack', 'one-time model and budget setup'),
  r('automate-me', 'hand', 'typed: /pstack:automate-me', 'writes a personal -mode skill; the kit already is one'),
  r('no-prose', 'hand', 'typed: /pstack:no-prose', 'a big audit of agent-facing prose; worth a session of its own'),
  r('create-verification-skill', 'hand', 'typed, in a repo with no scripted way to drive its app', 'writes a new skill into the repo; a setup job, not a per-task step'),
  r('maintain-verification-skill', 'hand', 'typed, now and then, in a repo that has one', 'periodic audit of that skill'),
  r('create-formal-verification-skill', 'hand', 'typed, for a race or protocol worth proving', 'formal methods; rare and costly'),
  r('maintain-formal-verification-skill', 'hand', 'typed, after code under a formal model changed', 'only where a formal model exists'),
  r('make-bot-ui', 'hand', 'typed, for a UI that wakes a Grok Bot over a webhook', 'no kit repo does that'),
];

// The pstack plugin folder (the one holding skills/ and docs/), or null when pstack isn't installed.
// installed_plugins.json names the live copy; otherwise the newest version in the plugin cache.
export function pstackDir(home = os.homedir()) {
  const plugins = path.join(home, '.claude', 'plugins');
  const ok = d => d && fs.existsSync(path.join(d, 'skills', 'sharpen', 'SKILL.md'));
  try {
    const installed = JSON.parse(fs.readFileSync(path.join(plugins, 'installed_plugins.json'), 'utf8')).plugins || {};
    for (const [id, copies] of Object.entries(installed))
      if (id.startsWith('pstack@')) for (const c of [].concat(copies)) if (ok(c.installPath)) return c.installPath.replace(/\\/g, '/');
  } catch {}
  const found = [];
  try {
    for (const market of fs.readdirSync(path.join(plugins, 'cache'))) {
      const base = path.join(plugins, 'cache', market, 'pstack');
      try { for (const v of fs.readdirSync(base)) if (ok(path.join(base, v))) found.push({ v: v.split(/[.-]/).map(x => Number(x) || 0), dir: path.join(base, v) }); } catch {}
    }
  } catch {}
  const newer = (a, b) => { for (let i = 0; i < Math.max(a.v.length, b.v.length); i++) if ((a.v[i] || 0) !== (b.v[i] || 0)) return (b.v[i] || 0) - (a.v[i] || 0); return 0; };
  found.sort(newer);
  return found[0] ? found[0].dir.replace(/\\/g, '/') : null;
}
