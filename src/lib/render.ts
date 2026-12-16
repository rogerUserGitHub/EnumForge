// Mustache-style command template renderer.
//
//   {{var}}            value, shell-quoted with shq()        missing -> <var>
//   {{var|filter}}     value through a named filter (smbcreds, mysqlglued, imap, urlpath, basedn)
//   {{#name}}…{{/name}} section: rendered when the flag / value is truthy
//   {{^name}}…{{/name}} inverted section
//   {{> partial}}      reusable snippet (credential blocks per tool family)
//   {{?hint}}          a value the user finds later (share name, folder): always <hint>
//   {{tool.x}}         tool naming from preferences (nxc/netexec, impacket-x / x.py)
//
// Output is a list of segments so the UI can highlight placeholders and values;
// segmentsToText() gives the plain string for copying.

import { imapQuote, shq, urlPath } from './shell';

export type Segment =
  | { t: 'text'; v: string }
  | { t: 'val'; v: string; name: string }
  | { t: 'ph'; v: string; name: string };

type Node =
  | { k: 'text'; v: string }
  | { k: 'var'; name: string; filter?: string }
  | { k: 'hint'; name: string }
  | { k: 'partial'; name: string }
  | { k: 'section'; name: string; inverted: boolean; children: Node[] };

export interface RenderContext {
  /** Variable values. undefined = not filled in (renders as <name>). */
  vars: Record<string, string | undefined>;
  /** Section switches. A section name not listed here falls back to "value is non-empty". */
  flags: Record<string, boolean>;
  /** Interactive lines (ftp>, IMAP) are shown as typed: no shell quoting. */
  interactive?: boolean;
}

export const KNOWN_VARS = [
  'target', 'port', 'domain', 'user', 'userlist', 'pass', 'passlist', 'hash',
  'lhost', 'seclists', 'outdir', 'scheme',
  'tool.nxc', 'tool.xfreerdp', 'tool.mongo', 'tool.odat',
] as const;

/** Section names that are switches rather than values. */
export const KNOWN_FLAGS = ['anon', 'creds', 'hash', 'userlist', 'passlist', 'nopass', 'defaultport'] as const;

export const FILTERS = ['smbcreds', 'mysqlglued', 'imap', 'urlpath', 'basedn'] as const;

/** tool.impacket.<script> resolves to impacket-<script> or <script>.py. */
const IMPACKET_VAR = /^tool\.impacket\.[a-z0-9-]+$/;

export const PARTIALS: Record<string, string> = {
  nxc_creds:
    '{{#userlist}}-u {{userlist}}{{/userlist}}{{^userlist}}-u {{user}}{{/userlist}} ' +
    '{{#hash}}-H {{hash}}{{/hash}}{{^hash}}{{#passlist}}-p {{passlist}}{{/passlist}}{{^passlist}}-p {{pass}}{{/passlist}}{{/hash}}',
  hydra_creds:
    '{{#userlist}}-L {{userlist}}{{/userlist}}{{^userlist}}-l {{user}}{{/userlist}} ' +
    '{{#passlist}}-P {{passlist}}{{/passlist}}{{^passlist}}-p {{pass}}{{/passlist}}',
  impacket_target:
    '{{#domain}}{{domain}}/{{/domain}}{{user}}{{^hash}}:{{pass}}{{/hash}}@{{target}}{{#hash}} -hashes :{{hash}}{{/hash}}',
  smbclient_creds: '{{#hash}}--pw-nt-hash -U {{hash|smbcreds}}{{/hash}}{{^hash}}-U {{pass|smbcreds}}{{/hash}}',
  evilwinrm_creds: '-u {{user}} {{#hash}}-H {{hash}}{{/hash}}{{^hash}}-p {{pass}}{{/hash}}',
};

export class TemplateError extends Error {}

const TOKEN = /\{\{\s*([#^/>?]?)\s*([^}]*?)\s*\}\}/g;
const cache = new Map<string, Node[]>();

export function parse(template: string): Node[] {
  const hit = cache.get(template);
  if (hit) return hit;
  const root: Node[] = [];
  const stack: { name: string; children: Node[] }[] = [{ name: '', children: root }];
  let last = 0;
  for (const m of template.matchAll(TOKEN)) {
    const top = stack[stack.length - 1]!;
    if (m.index > last) top.children.push({ k: 'text', v: template.slice(last, m.index) });
    last = m.index + m[0].length;
    const sigil = m[1] ?? '';
    const body = m[2] ?? '';
    if (!body) throw new TemplateError(`empty tag in: ${template}`);
    if (sigil === '#' || sigil === '^') {
      const node: Node = { k: 'section', name: body, inverted: sigil === '^', children: [] };
      top.children.push(node);
      stack.push({ name: body, children: node.children });
    } else if (sigil === '/') {
      if (stack.length === 1 || top.name !== body) {
        throw new TemplateError(`unexpected {{/${body}}} in: ${template}`);
      }
      stack.pop();
    } else if (sigil === '>') {
      top.children.push({ k: 'partial', name: body });
    } else if (sigil === '?') {
      top.children.push({ k: 'hint', name: body });
    } else {
      const [name = '', filter] = body.split('|').map((s) => s.trim());
      top.children.push(filter ? { k: 'var', name, filter } : { k: 'var', name });
    }
  }
  if (stack.length > 1) throw new TemplateError(`unclosed {{#${stack[stack.length - 1]!.name}}} in: ${template}`);
  if (last < template.length) root.push({ k: 'text', v: template.slice(last) });
  if (template.includes('{{') && root.some((n) => n.k === 'text' && n.v.includes('{{'))) {
    throw new TemplateError(`malformed tag in: ${template}`);
  }
  cache.set(template, root);
  return root;
}

function truthy(name: string, ctx: RenderContext): boolean {
  if (name in ctx.flags) return ctx.flags[name]!;
  const v = ctx.vars[name];
  return v !== undefined && v !== '';
}

function placeholder(name: string): Segment {
  return { t: 'ph', v: `<${name}>`, name };
}

function renderVar(name: string, filter: string | undefined, ctx: RenderContext): Segment {
  const value = ctx.vars[name];
  const q = (s: string) => (ctx.interactive ? s : shq(s));
  switch (filter) {
    case undefined:
      return value === undefined ? placeholder(name) : { t: 'val', v: q(value), name };
    case 'smbcreds': {
      // smbclient -U 'user%secret'
      const user = ctx.vars.user;
      if (user === undefined || value === undefined) {
        return { t: 'ph', v: `${user ?? '<user>'}%${value ?? `<${name}>`}`, name };
      }
      return { t: 'val', v: q(`${user}%${value}`), name };
    }
    case 'mysqlglued':
      // mysql -p<pass> (no space, or mysql asks interactively)
      return value === undefined ? { t: 'ph', v: `-p<${name}>`, name } : { t: 'val', v: '-p' + q(value), name };
    case 'imap':
      return value === undefined ? placeholder(name) : { t: 'val', v: imapQuote(value), name };
    case 'urlpath':
      return value === undefined ? placeholder(name) : { t: 'val', v: urlPath(value), name };
    case 'basedn':
      // example.lab → DC=example,DC=lab (LDAP search base)
      return value === undefined
        ? { t: 'ph', v: '<basedn>', name }
        : { t: 'val', v: q(value.split('.').filter(Boolean).map((p) => `DC=${p}`).join(',')), name };
    default:
      throw new TemplateError(`unknown filter |${filter}`);
  }
}

function walk(nodes: Node[], ctx: RenderContext, out: Segment[], depth: number): void {
  if (depth > 10) throw new TemplateError('partials nested too deeply');
  for (const n of nodes) {
    switch (n.k) {
      case 'text':
        out.push({ t: 'text', v: n.v });
        break;
      case 'hint':
        out.push(placeholder(n.name));
        break;
      case 'var':
        if (IMPACKET_VAR.test(n.name)) {
          const script = n.name.slice('tool.impacket.'.length);
          out.push({ t: 'text', v: ctx.vars['tool.impacket'] === 'py' ? `${script}.py` : `impacket-${script}` });
        } else if (n.name.startsWith('tool.')) {
          // Tool names come from preferences, never from user input: insert as-is.
          out.push({ t: 'text', v: ctx.vars[n.name] ?? n.name.slice(5) });
        } else {
          out.push(renderVar(n.name, n.filter, ctx));
        }
        break;
      case 'partial': {
        const p = PARTIALS[n.name];
        if (p === undefined) throw new TemplateError(`unknown partial {{> ${n.name}}}`);
        walk(parse(p), ctx, out, depth + 1);
        break;
      }
      case 'section':
        if (truthy(n.name, ctx) !== n.inverted) walk(n.children, ctx, out, depth);
        break;
    }
  }
}

/** Merge adjacent text segments so output is easy to compare and render. */
function compact(segs: Segment[]): Segment[] {
  const out: Segment[] = [];
  for (const s of segs) {
    const prev = out[out.length - 1];
    if (s.t === 'text' && prev?.t === 'text') prev.v += s.v;
    else if (s.v !== '' || s.t !== 'text') out.push({ ...s });
  }
  return out;
}

export function render(template: string, ctx: RenderContext): Segment[] {
  const out: Segment[] = [];
  walk(parse(template), ctx, out, 0);
  return compact(out);
}

export function segmentsToText(segs: Segment[]): string {
  return segs.map((s) => s.v).join('');
}

export function renderText(template: string, ctx: RenderContext): string {
  return segmentsToText(render(template, ctx));
}

/**
 * Check a template for unknown variables, filters, sections and partials.
 * Used by the content build so that bad data fails the build. Returns error strings.
 */
export function checkTemplate(template: string): string[] {
  const errors: string[] = [];
  let nodes: Node[];
  try {
    nodes = parse(template);
  } catch (e) {
    return [(e as Error).message];
  }
  const vars = new Set<string>(KNOWN_VARS);
  const sections = new Set<string>([...KNOWN_VARS, ...KNOWN_FLAGS]);
  const visit = (ns: Node[]) => {
    for (const n of ns) {
      if (n.k === 'var') {
        if (!vars.has(n.name) && !IMPACKET_VAR.test(n.name)) errors.push(`unknown variable {{${n.name}}}`);
        if (n.filter && !(FILTERS as readonly string[]).includes(n.filter)) errors.push(`unknown filter |${n.filter}`);
      } else if (n.k === 'partial') {
        if (!(n.name in PARTIALS)) errors.push(`unknown partial {{> ${n.name}}}`);
      } else if (n.k === 'hint') {
        if (!/^[a-z][a-z0-9_-]*$/.test(n.name)) errors.push(`bad hint {{?${n.name}}}`);
      } else if (n.k === 'section') {
        if (!sections.has(n.name)) errors.push(`unknown section {{#${n.name}}}`);
        visit(n.children);
      }
    }
  };
  visit(nodes);
  return errors;
}
