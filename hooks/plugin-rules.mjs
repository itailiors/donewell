// SessionStart hook, for the DoneWell plugin only. install.mjs writes the global rules into ~/.claude/CLAUDE.md; a
// plugin can't, so this hands them to Claude at the start of each session, and again after /clear or compaction.
// Where install.mjs has already written them (its managed block is there), it adds nothing.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readEvent, context, config, isPlugin, kitShown } from './workflow-lib.mjs';

if (!isPlugin()) process.exit(0);
await readEvent();
const read = f => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
if (/<!-- donewell:start/.test(read(path.join(os.homedir(), '.claude', 'CLAUDE.md')))) process.exit(0);
const rules = read(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'CLAUDE.global.md')).trim();
if (!rules) process.exit(0);
const cfg = config();
context('SessionStart', [
  'DoneWell is on (plugin). These are the person\'s standing rules for every repo:',
  rules,
  `The kit's files are in ${kitShown()}: wherever a rule or skill says ~/.claude/donewell/kit, read them from there. The hooks call the person ${cfg.person}.`,
].join('\n\n'));
