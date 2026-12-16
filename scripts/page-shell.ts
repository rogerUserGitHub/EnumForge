// The frame every static page shares: <head> (SEO tags), header, nav, footer.
// Mirrors src/components/layout/* so static pages and the tool look the same.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Content } from '../src/schema';
import { headTags, type HeadOptions } from './seo';

export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const NAV = [
  ['Tool', '/'],
  ['Services', '/services/'],
  ['Guide', '/guide/'],
  ['Ports', '/ports/'],
  ['FAQ', '/faq/'],
  ['About', '/about/'],
] as const;

/** The footer's links to every service page (internal links for people and crawlers). */
export function serviceLinks(c: Content): string {
  return c.services.map((s) => `<a href="/services/${s.id}/">${esc(s.button)}</a>`).join(' · ');
}

export interface ShellOptions extends HeadOptions {
  body: string;
  /** Nav item to mark as current, when it differs from path. */
  navCurrent?: string;
  bodyClass?: string;
}

export function shell(root: string, c: Content, o: ShellOptions): string {
  const logo = readFileSync(join(root, 'src/components/layout/logo.txt'), 'utf8').replace(/\n$/, '');
  const current = o.navCurrent ?? o.path;
  const nav = NAV.map(([label, href]) => `<a href="${href}"${href === current ? ' aria-current="page"' : ''}>${label}</a>`).join(
    '<span class="nav-sep" aria-hidden="true"> | </span>',
  );
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    ${headTags({ ...o, modified: o.modified ?? c.builtAt })}
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="stylesheet" href="/src/styles/base.css" />
    <link rel="stylesheet" href="/src/styles/paper.css" />
    <link rel="stylesheet" href="/src/styles/page.css" />
  </head>
  <body>
    <div class="page">
      <header class="masthead">
        <div class="stamp">Last updated: ${esc(c.builtAt)}</div>
        <a href="/" class="logo-link" aria-label="EnumForge home"><pre class="logo" aria-hidden="true">${esc(logo)}</pre></a>
        <p class="tagline">Pick a port. Get the commands.</p>
      </header>
      <nav class="navbar" aria-label="Main"><span class="nav-rule" aria-hidden="true">═══</span>${nav}</nav>
      <main class="content prose${o.bodyClass ? ` ${o.bodyClass}` : ''}">
${o.body}
      </main>
      <footer class="footer">
        <hr />
        <p><b>EnumForge</b> · for authorized security testing only · <a href="/guide/">Guide</a> · <a href="/faq/">FAQ</a> · <a href="/about/">About</a> · <a href="/privacy/">Privacy</a></p>
        <p class="footer-services"><b>Cheat sheets:</b> ${serviceLinks(c)}</p>
        <p>Commands are built in your browser. What you type is never sent anywhere.</p>
        <p class="footer-last"><span>made by <a href="https://dirkx.dev" rel="noopener">dirkx.dev</a></span><span>Last updated: ${esc(c.builtAt)}</span></p>
      </footer>
    </div>
  </body>
</html>
`;
}
