import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import contentJson from '../src/generated/content.json';
import { checkContent } from '../src/lib/content-check';
import { buildOutput } from '../src/lib/output';
import { initialState, reducer, type AppState } from '../src/lib/state';
import type { Content, ServiceSrc } from '../src/schema';

const content = contentJson as unknown as Content;
const allIds = content.services.map((s) => s.id);

/** The four credential setups every command must render in. */
function scenarios(filled: boolean): [string, AppState][] {
  const base = () => {
    let s = reducer(initialState(), { type: 'setServices', ids: allIds });
    if (filled) {
      const set = (field: keyof AppState['inputs'], value: string) => (s = reducer(s, { type: 'setInput', field, value }));
      set('target', '10.10.10.5');
      set('domain', 'example.lab');
      set('user', 'alice');
      set('userlist', 'users.txt');
      set('pass', "Winter'26 $(id)");
      set('passlist', 'passwords.txt');
      set('hash', 'aad3b435b51404eeaad3b435b51404ee');
      set('lhost', '10.10.14.4');
      set('outdir', 'loot/10.10.10.5');
    }
    return s;
  };
  const anon = reducer(base(), { type: 'setAuth', value: 'anon' });
  const creds = reducer(base(), { type: 'setAuth', value: 'creds' });
  let lists = reducer(creds, { type: 'setUserMode', value: 'list' });
  lists = reducer(lists, { type: 'setPassMode', value: 'list' });
  const hash = reducer(base(), { type: 'setAuth', value: 'hash' });
  return [
    ['anon', anon],
    ['creds', creds],
    ['creds+lists', lists],
    ['hash', hash],
  ];
}

function everyCommand(state: AppState) {
  return buildOutput(content, state).services.flatMap((r) =>
    r.steps.flatMap((st) => st.tabs.flatMap((t) => t.commands.map((c) => ({ where: `${st.key} [${t.tool}]`, c })))),
  );
}

describe('content', () => {
  it('has the pilot services', () => {
    expect(allIds).toEqual(expect.arrayContaining(['smb', 'ftp', 'imap']));
  });

  it('every service has about and steps; every step has why and a tag', () => {
    for (const s of content.services) {
      expect(s.aboutHtml.length, s.id).toBeGreaterThan(50);
      expect(s.steps.length, s.id).toBeGreaterThan(0);
      for (const st of s.steps) {
        expect(st.whyHtml.length, st.id).toBeGreaterThan(0);
        expect(st.tags.length, st.id).toBeGreaterThan(0);
      }
    }
  });

  it('every tool, next and see_also link resolves', () => {
    const steps = new Set(content.services.flatMap((s) => s.steps.map((st) => `${s.id}#${st.id}`)));
    for (const s of content.services) {
      for (const o of s.see_also) expect(allIds, `${s.id} see_also`).toContain(o);
      for (const st of s.steps) {
        for (const b of st.tools) expect(content.tools[b.tool], `${st.id} ${b.tool}`).toBeDefined();
        for (const n of st.next ?? []) {
          if (n.step) expect(steps.has(n.step), n.step).toBe(true);
          if (n.service) expect(allIds).toContain(n.service);
        }
      }
    }
  });

  for (const filled of [true, false]) {
    for (const [name, state] of scenarios(filled)) {
      it(`every command renders without leftover {{ (${name}, ${filled ? 'filled in' : 'empty fields'})`, () => {
        for (const { where, c } of everyCommand(state)) {
          expect(c.text, where).not.toMatch(/\{\{|\}\}/);
          if (c.note) expect(c.note, where).not.toMatch(/\{\{|\}\}/);
          // In list mode, single-user/password commands rightly show <user>/<pass>.
          const must = name === 'creds+lists' ? /<(target|port|hash|domain|userlist|passlist)>/ : /<(target|port|user|pass|hash|domain|userlist|passlist)>/;
          if (filled) expect(c.text, where).not.toMatch(must);
        }
      });
    }
  }

  it('every non-interactive command is valid bash syntax (bash -n) with sample values', () => {
    const lines: string[] = [];
    for (const [, state] of scenarios(true)) {
      for (const { c } of everyCommand(state)) {
        if (c.interactive) continue;
        // {{?hint}} placeholders (<share>) stand for values found later.
        lines.push(c.text.replace(/<([a-z][a-z0-9_-]*)>/g, 'x_$1'));
      }
    }
    expect(() => execFileSync('bash', ['-n'], { input: lines.join('\n') })).not.toThrow();
  });

  it('Markdown is fully converted (no raw ** or table pipes left over)', () => {
    const html: string[] = [];
    for (const s of content.services) {
      html.push(s.aboutHtml, ...(s.howItWorks ?? []).flatMap((p) => ('html' in p ? [p.html] : [])));
      for (const st of s.steps) html.push(st.whyHtml, st.detailsHtml ?? '', ...(st.readOutputHtml ?? []));
      for (const t of [...(s.reference ?? []), ...s.steps.flatMap((x) => x.tables ?? [])]) html.push(...t.rows.flat());
    }
    for (const e of Object.values(content.explainers)) html.push(e.html);
    for (const h of html) {
      expect(h).not.toMatch(/\*\*/);
      expect(h).not.toMatch(/^\s*\|.*\|\s*$/m);
      expect(h).not.toMatch(/<script/i);
    }
  });

  it('checkContent catches broken cross-references', () => {
    const broken = {
      id: 'x', name: 'X', button: 'X', ports: [{ port: 1, proto: 'tcp' }], aliases: [], category: 'file', os: [], tags: [],
      summary: 's', about: 'a', auth_modes: ['anon'], see_also: ['nope'], sources: [],
      steps: [{ id: 'a', title: 't', why: 'w {{target}}', tags: ['scan'], machine: 'attacker', when: ['creds'],
        tools: [{ tool: 'ghost', commands: [{ cmd: 'x {{tagret}}' }] }], next: [{ text: 'n', step: 'x#zzz' }] }],
    } as unknown as ServiceSrc;
    const errors = checkContent([broken], [], []).join('\n');
    expect(errors).toMatch(/see_also 'nope'/);
    expect(errors).toMatch(/tool 'ghost'/);
    expect(errors).toMatch(/unknown variable \{\{tagret\}\}/);
    expect(errors).toMatch(/next step 'x#zzz'/);
    expect(errors).toMatch(/when 'creds'/);
    expect(errors).toMatch(/only allowed in cmd and note/);
  });
});

describe('privacy', () => {
  it('our own code makes no network requests (no fetch / XHR / sendBeacon / WebSocket)', () => {
    const files: string[] = [];
    const walk = (d: string) => {
      for (const e of readdirSync(d, { withFileTypes: true })) {
        if (e.isDirectory()) {
          if (e.name !== 'generated') walk(join(d, e.name));
        } else if (/\.(ts|tsx)$/.test(e.name)) files.push(join(d, e.name));
      }
    };
    walk(join(__dirname, '..', 'src'));
    for (const f of files) {
      if (f.endsWith('analytics.ts')) continue; // the only file allowed to talk to Google (milestone 7)
      const src = readFileSync(f, 'utf8');
      expect(src, f).not.toMatch(/\bfetch\s*\(|XMLHttpRequest|sendBeacon|new WebSocket|EventSource/);
    }
  });
});
