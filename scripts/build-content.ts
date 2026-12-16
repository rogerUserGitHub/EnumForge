// YAML → zod validate → cross-checks → Markdown→HTML → src/generated/content.json
//
// Run with `npm run content` (dev, build and test run it first). Any error
// fails the build with a list of what is wrong and where.

import { execSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml } from 'yaml';
import { z } from 'zod';
import { checkContent } from '../src/lib/content-check';
import { writePages } from './build-pages';
import { block, inline } from './markdown';
import {
  NO_PORT,
  ServiceSchema,
  TipsFileSchema,
  ToolsFileSchema,
  type Content,
  type GenService,
  type GenTable,
  type GenTool,
  type HowPart,
  type ServiceSrc,
} from '../src/schema';

function table(t: { title?: string; columns: string[]; rows: string[][] }): GenTable {
  return { ...(t.title ? { title: t.title } : {}), columns: t.columns, rows: t.rows.map((r) => r.map(inline)) };
}

function howItWorks(src: string): HowPart[] {
  const parts: HowPart[] = [];
  let last = 0;
  for (const m of src.matchAll(/\{\{explainer:([a-z0-9-]+)\}\}/g)) {
    const before = src.slice(last, m.index).trim();
    if (before) parts.push({ html: block(before) });
    parts.push({ explainer: m[1]! });
    last = m.index + m[0].length;
  }
  const rest = src.slice(last).trim();
  if (rest) parts.push({ html: block(rest) });
  return parts;
}

function strip<T extends object>(o: T): T {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;
}

function toGen(s: ServiceSrc): GenService {
  const def = s.ports.find((p) => p.default) ?? s.ports[0];
  return strip({
    id: s.id,
    name: s.name,
    button: s.button,
    ports: s.ports,
    defaultPort: def?.port ?? NO_PORT,
    aliases: s.aliases,
    category: s.category,
    os: s.os,
    tags: s.tags,
    summary: s.summary.trim(),
    seo: s.seo,
    aboutHtml: block(s.about),
    howItWorks: s.how_it_works ? howItWorks(s.how_it_works) : undefined,
    auth_modes: s.auth_modes,
    steps: s.steps.map((st) =>
      strip({
        id: st.id,
        title: st.title,
        whyHtml: inline(st.why),
        detailsHtml: st.details ? block(st.details) : undefined,
        tags: st.tags,
        machine: st.machine,
        when: st.when,
        tools: st.tools.map((b) => ({ tool: b.tool, commands: b.commands.map((c) => strip({ ...c, cmd: c.cmd.replace(/\n+$/, '') })) })),
        output: st.output?.replace(/\n+$/, ''),
        readOutputHtml: st.read_output?.map(inline),
        tables: st.tables?.map(table),
        warnings: st.warnings?.map((w) => ({ type: w.type, html: inline(w.text) })),
        next: st.next?.map((n) => strip({ html: inline(n.text), step: n.step, service: n.service })),
      }),
    ),
    reference: s.reference?.map(table),
    troubleshooting: s.troubleshooting?.map((r) => ({ symptom: inline(r.symptom), cause: inline(r.cause), fix: inline(r.fix) })),
    config_review: s.config_review
      ? strip({
          file: s.config_review.file,
          read: s.config_review.read.trim(),
          introHtml: s.config_review.intro ? block(s.config_review.intro) : undefined,
          rows: s.config_review.rows.map((r) => ({ setting: r.setting, why: inline(r.why) })),
        })
      : undefined,
    report: s.report ? { findings: s.report.findings.map(inline), remediationHtml: block(s.report.remediation) } : undefined,
    see_also: s.see_also,
    sources: s.sources,
  });
}

function gitDate(root: string): string {
  try {
    const d = execSync('git log -1 --format=%cs', { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(d)) return d;
  } catch {
    /* no commits yet */
  }
  return new Date().toISOString().slice(0, 10);
}

function issues(file: string, err: z.ZodError): string[] {
  return err.issues.map((i) => `${file}: ${i.path.join('.') || '(root)'}: ${i.message}`);
}

export function buildContent(root: string): Content {
  const dir = join(root, 'content');
  const errors: string[] = [];

  const services: ServiceSrc[] = [];
  for (const f of readdirSync(join(dir, 'services')).filter((f) => f.endsWith('.yaml')).sort()) {
    let raw: unknown;
    try {
      raw = parseYaml(readFileSync(join(dir, 'services', f), 'utf8'));
    } catch (e) {
      errors.push(`services/${f}: ${(e as Error).message.split('\n')[0]}`);
      continue;
    }
    const r = ServiceSchema.safeParse(raw);
    if (!r.success) {
      errors.push(...issues(`services/${f}`, r.error));
      continue;
    }
    if (`${r.data.id}.yaml` !== f) errors.push(`services/${f}: id '${r.data.id}' does not match the file name`);
    services.push(r.data);
  }

  const toolsR = ToolsFileSchema.safeParse(parseYaml(readFileSync(join(dir, 'tools.yaml'), 'utf8')));
  if (!toolsR.success) errors.push(...issues('tools.yaml', toolsR.error));
  const tipsR = TipsFileSchema.safeParse(parseYaml(readFileSync(join(dir, 'tips.yaml'), 'utf8')));
  if (!tipsR.success) errors.push(...issues('tips.yaml', tipsR.error));

  const explainers: Content['explainers'] = {};
  for (const f of readdirSync(join(dir, 'explainers')).filter((f) => f.endsWith('.md')).sort()) {
    const src = readFileSync(join(dir, 'explainers', f), 'utf8');
    const m = /^#\s+(.+)\n/.exec(src);
    if (!m) {
      errors.push(`explainers/${f}: must start with a "# Title" line`);
      continue;
    }
    explainers[basename(f, '.md')] = { title: m[1]!.trim(), html: block(src.slice(m[0].length)) };
  }

  const tools = toolsR.success ? toolsR.data : [];
  errors.push(...checkContent(services, tools, Object.keys(explainers)));
  if (errors.length) {
    throw new Error(`Content has ${errors.length} error(s):\n  - ${errors.join('\n  - ')}`);
  }

  const gen = services.map(toGen).sort((a, b) => a.defaultPort - b.defaultPort || a.id.localeCompare(b.id));
  return {
    services: gen,
    tools: Object.fromEntries(tools.map((t): [string, GenTool] => [t.id, strip({ ...t })])),
    explainers,
    tips: tipsR.success ? tipsR.data : [],
    builtAt: gitDate(root),
  };
}

export function writeContent(root: string): Content {
  const content = buildContent(root);
  const out = join(root, 'src', 'generated', 'content.json');
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(content, null, 1) + '\n');
  return content;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  try {
    const c = writeContent(root);
    const pages = writePages(root, c);
    const steps = c.services.reduce((n, s) => n + s.steps.length, 0);
    console.log(`content: ${c.services.length} services, ${steps} steps, ${Object.keys(c.tools).length} tools → src/generated/content.json; ${pages.length} pages`);
  } catch (e) {
    console.error((e as Error).message);
    process.exit(1);
  }
}
