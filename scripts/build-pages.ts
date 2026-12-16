// Static pages: content/pages/*.md, the Ports table, one cheat sheet per
// service and the 404 page → <page>/index.html at the project root, which Vite
// builds as extra entries. Plain HTML with the shared header, nav and footer:
// they work without JS. Also writes public/sitemap.xml, public/robots.txt and
// src/generated/home-seo.json (head tags + links for the tool's index.html).

import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parse as parseYaml } from 'yaml';
import { z } from 'zod';
import type { Content } from '../src/schema';
import { addHeadingIds, block, inline, PAGE_SANITIZE } from './markdown';
import { esc, shell } from './page-shell';
import { HOME, headTags, homeLd, robots, sitemap } from './seo';
import { servicePage, servicePath, servicesIndex, toolLink } from './service-pages';

/** Pages built from Markdown in content/pages/. */
export const MD_PAGES = ['guide', 'faq', 'about', 'privacy'] as const;

/** Every generated HTML file, relative to the project root (also the Vite inputs). */
export function pageFiles(c: Content): string[] {
  return [
    ...MD_PAGES.map((p) => `${p}/index.html`),
    'ports/index.html',
    'services/index.html',
    ...c.services.map((s) => `services/${s.id}/index.html`),
    '404.html',
  ];
}

const FrontMatter = z.strictObject({
  title: z.string(),
  /** Search result title, when it should say more than the page heading. */
  seo_title: z.string().max(65).optional(),
  intro: z.string().optional(),
  /** Meta description; defaults to intro. */
  description: z.string().max(160).optional(),
  toc: z.boolean().optional(),
});
const PortsFile = z.array(z.strictObject({ port: z.string(), service: z.string(), id: z.string().optional(), first: z.string() })).min(1);

function mdPage(root: string, c: Content, name: string): string {
  const src = readFileSync(join(root, 'content/pages', `${name}.md`), 'utf8');
  const m = /^---\n([\s\S]*?)\n---\n/.exec(src);
  if (!m) throw new Error(`pages/${name}.md: missing front matter (--- title: … ---)`);
  const fm = FrontMatter.safeParse(parseYaml(m[1]!));
  if (!fm.success) throw new Error(`pages/${name}.md: ${fm.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`);
  const { html, headings } = addHeadingIds(block(src.slice(m[0].length), PAGE_SANITIZE));
  const toc = fm.data.toc
    ? `<nav class="toc" aria-label="On this page"><div class="toc-h">On this page</div><ol>${headings
        .map((h) => `<li><a href="#${h.id}">${h.text}</a></li>`)
        .join('')}</ol></nav>`
    : '';
  const body = [`<h1>${esc(fm.data.title)}</h1>`, fm.data.intro ? `<p class="intro">${inline(fm.data.intro)}</p>` : '', toc, html]
    .filter(Boolean)
    .join('\n');
  return shell(root, c, {
    path: `/${name}/`,
    title: fm.data.seo_title ?? fm.data.title,
    description: fm.data.description ?? fm.data.intro ?? fm.data.title,
    body,
  });
}

function portsPage(root: string, c: Content): string {
  const r = PortsFile.safeParse(parseYaml(readFileSync(join(root, 'content/ports.yaml'), 'utf8')));
  if (!r.success) throw new Error(`ports.yaml: ${r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`);
  const built = new Set(c.services.map((s) => s.id));
  const rows = r.data
    .map((p) => {
      const ok = p.id && built.has(p.id);
      const svc = ok ? `<a href="${servicePath(p.id!)}">${esc(p.service)}</a>` : esc(p.service);
      const status = ok ? `<a href="${toolLink(p.id!)}">open in tool</a>` : '<span class="muted">coming</span>';
      return `<tr><td class="mono">${esc(p.port)}</td><td>${svc}</td><td>${inline(p.first)}</td><td>${status}</td></tr>`;
    })
    .join('\n');
  const body = `<h1>Common pentest ports</h1>
<p class="intro">Open port → service → the first thing to try. The service name opens its cheat sheet; <i>open in tool</i> selects it in EnumForge so you can fill in the target.</p>
<div class="table-wrap"><table class="ports">
<thead><tr><th>Port</th><th>Service</th><th>First step</th><th>Tool</th></tr></thead>
<tbody>
${rows}
</tbody></table></div>
<p class="muted">“coming” = not in the tool yet. The default ports are a starting point: services run anywhere, so trust the version scan over the port number.</p>`;
  return shell(root, c, {
    path: '/ports/',
    title: 'Common Pentest Ports Cheat Sheet: Port → Service → First Step',
    description:
      'Quick reference of common pentest ports (21, 22, 25, 53, 80, 139, 445, 1433, 3306, 3389, 5985 …): which service runs there and the first enumeration step.',
    body,
  });
}

function notFoundPage(root: string, c: Content): string {
  const body = `<h1>404: port closed</h1>
<pre class="nmap-404">Starting Nmap ( https://nmap.org )
Nmap scan report for enumforge (this page)
Host is up (0.00042s latency).

PORT     STATE   SERVICE
404/tcp  <b>closed</b>  http-page

Nmap done: 1 IP address (1 host up) scanned in 0.13 seconds</pre>
<p>That page doesn't exist. Try the <a href="/services/">service cheat sheets</a>, the <a href="/ports/">Ports reference</a>, or go back to <a href="/">the tool</a>.</p>`;
  return shell(root, c, { path: '/404', title: '404: port closed', description: 'Page not found.', noindex: true, body });
}

export function buildPages(root: string, c: Content): { file: string; html: string }[] {
  return [
    ...MD_PAGES.map((p) => ({ file: `${p}/index.html`, html: mdPage(root, c, p) })),
    { file: 'ports/index.html', html: portsPage(root, c) },
    { file: 'services/index.html', html: servicesIndex(root, c) },
    ...c.services.map((s) => ({ file: `services/${s.id}/index.html`, html: servicePage(root, c, s) })),
    { file: '404.html', html: notFoundPage(root, c) },
  ];
}

/** URL paths for the sitemap: every indexable page. */
export function sitemapPaths(c: Content): string[] {
  return ['/', '/services/', ...c.services.map((s) => servicePath(s.id)), '/ports/', '/guide/', '/faq/', '/about/', '/privacy/'];
}

/** What the tool's index.html gets at build time (see vite.config.ts). */
export function homeSeo(c: Content): { head: string; links: string } {
  return {
    head: headTags({ path: '/', title: HOME.title, description: HOME.description, ld: homeLd(c.services.map((s) => s.name)) }),
    links: c.services.map((s) => `<li><a href="${servicePath(s.id)}">${esc(s.name)} enumeration</a></li>`).join(''),
  };
}

export function writePages(root: string, c: Content): string[] {
  // Service pages are regenerated from scratch, so a removed service leaves nothing behind.
  rmSync(join(root, 'services'), { recursive: true, force: true });
  const pages = buildPages(root, c);
  const write = (file: string, text: string) => {
    const out = join(root, file);
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, text);
  };
  for (const p of pages) write(p.file, p.html);
  write('public/sitemap.xml', sitemap(sitemapPaths(c), c.builtAt));
  write('public/robots.txt', robots());
  write('src/generated/home-seo.json', JSON.stringify(homeSeo(c), null, 1) + '\n');
  return pages.map((p) => p.file);
}
