// Render every non-interactive command in every auth mode with sample values
// and run `shellcheck -s bash` over them. Used in CI (SPEC section 12).

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { buildOutput } from '../src/lib/output';
import { initialState, reducer, type AppState } from '../src/lib/state';
import type { AuthMode, Content } from '../src/schema';

// Known false positives: SC2016 (single-quoted $ in awk programs is intended).
const EXCLUDE = ['SC2016'];

const content = JSON.parse(readFileSync(new URL('../src/generated/content.json', import.meta.url), 'utf8')) as Content;
const lines = new Set<string>();
for (const auth of ['anon', 'creds', 'hash'] as AuthMode[]) {
  for (const lists of [false, true]) {
    let s: AppState = reducer(initialState(), { type: 'setServices', ids: content.services.map((x) => x.id) });
    const set = (field: keyof AppState['inputs'], value: string) => (s = reducer(s, { type: 'setInput', field, value }));
    set('target', '10.10.10.5'); set('domain', 'example.lab'); set('user', 'alice'); set('userlist', 'users.txt');
    set('pass', "Winter'26 $(id)"); set('passlist', 'passwords.txt'); set('hash', 'aad3b435b51404eeaad3b435b51404ee');
    set('lhost', '10.10.14.4'); set('outdir', 'loot/10.10.10.5');
    s = reducer(s, { type: 'setAuth', value: auth });
    if (lists) { s = reducer(s, { type: 'setUserMode', value: 'list' }); s = reducer(s, { type: 'setPassMode', value: 'list' }); }
    for (const r of buildOutput(content, s).services)
      for (const st of r.steps) for (const t of st.tabs) for (const c of t.commands)
        if (!c.interactive) lines.add(c.text.replace(/<([a-z][a-z0-9_-]*)>/g, 'x_$1'));
  }
}
const script = '#!/bin/bash\n' + [...lines].join('\n') + '\n';
try {
  execFileSync('shellcheck', ['-s', 'bash', '-e', EXCLUDE.join(','), '-'], { input: script, stdio: ['pipe', 'inherit', 'inherit'] });
  console.log(`shellcheck: ${lines.size} commands OK`);
} catch (e) {
  if ((e as NodeJS.ErrnoException).code === 'ENOENT') {
    console.error('shellcheck is not installed (brew install shellcheck / apt install shellcheck)');
  }
  process.exit(1);
}
