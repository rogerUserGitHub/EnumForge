import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildPages, homeSeo, pageFiles, sitemapPaths } from '../scripts/build-pages';
import { block, PAGE_SANITIZE } from '../scripts/markdown';
import { HOME, robots, sitemap } from '../scripts/seo';
import contentJson from '../src/generated/content.json';
import { generatedPages } from '../vite.config';
import type { Content } from '../src/schema';

const root = join(__dirname, '..');
const content = contentJson as unknown as Content;
const pages = buildPages(root, content);
const byFile = new Map(pages.map((p) => [p.file, p.html]));
const fileFor = (href: string) => (href === '/' ? 'index.html' : href.replace(/^\//, '').replace(/\/$/, '/index.html'));
const exists = (file: string) => file === 'index.html' || byFile.has(file);

describe('static pages', () => {
  it('every nav and footer link points to a page that is built', () => {
    for (const p of pages) {
      for (const m of p.html.matchAll(/href="(\/[a-z0-9/-]*)(#[^"]*)?"/g)) {
        expect(exists(fileFor(m[1]!)), `${p.file} → ${m[1]}`).toBe(true);
      }
    }
    // The React nav and footer link to the same pages.
    for (const f of ['src/components/layout/NavBar.tsx', 'src/components/layout/Footer.tsx']) {
      for (const m of readFileSync(join(root, f), 'utf8').matchAll(/['"](\/[a-z]+\/)['"]/g)) {
        expect(exists(fileFor(m[1]!)), `${f} → ${m[1]}`).toBe(true);
      }
    }
  });

  it('every generated page is a Vite build input', () => {
    expect(new Set(generatedPages())).toEqual(new Set(pageFiles(content)));
  });

  it('pages work without JavaScript (no executable scripts; JSON-LD data only)', () => {
    for (const p of pages) {
      for (const m of p.html.matchAll(/<script([^>]*)>/gi)) expect(m[1], p.file).toBe(' type="application/ld+json"');
    }
  });

  it('in-site anchors resolve to a heading id', () => {
    for (const p of pages) {
      for (const m of p.html.matchAll(/href="(\/[a-z0-9/-]+\/)#([a-z0-9-]+)"/g)) {
        const target = byFile.get(fileFor(m[1]!))!;
        expect(target, `${p.file} → ${m[1]}#${m[2]}`).toContain(`id="${m[2]}"`);
      }
      for (const m of p.html.matchAll(/href="#([a-z0-9-]+)"/g)) {
        expect(p.html, `${p.file} #${m[1]}`).toContain(`id="${m[1]}"`);
      }
    }
  });

  it('Ports links only to services the tool has', () => {
    const page = byFile.get('ports/index.html')!;
    const ports = page.slice(page.indexOf('<table class="ports">'), page.indexOf('</table>'));
    const ids = new Set(content.services.filter((s) => s.ports.length > 0).map((s) => s.id));
    const linked = [...ports.matchAll(/href="\/services\/([a-z0-9-]+)\/"/g)].map((m) => m[1]!);
    expect(new Set(linked)).toEqual(ids);
  });

  it('marks the current page in the nav', () => {
    expect(byFile.get('faq/index.html')).toContain('<a href="/faq/" aria-current="page">FAQ</a>');
  });

  it('has the guide table of contents and the nmap-style 404', () => {
    expect(byFile.get('guide/index.html')).toContain('class="toc"');
    expect(byFile.get('404.html')).toContain('404/tcp');
  });
});

describe('images on static pages', () => {
  it('About shows the banner', () => {
    const about = buildPages(root, contentJson as unknown as Content).find((p) => p.file === 'about/index.html')!;
    expect(about.html).toContain('<img src="/img/enumforge-banner.jpg"');
  });

  it('keeps our own images and drops outside ones (no third-party requests)', () => {
    expect(block('![a](/img/x.jpg)', PAGE_SANITIZE)).toContain('<img src="/img/x.jpg"');
    expect(block('![a](https://evil.example/x.png)', PAGE_SANITIZE)).not.toContain('<img');
    expect(block('![a](//evil.example/x.png)', PAGE_SANITIZE)).not.toContain('<img');
    expect(block('![a](/img/x.jpg)')).not.toContain('<img');
  });
});

describe('SEO', () => {
  const indexable = pages.filter((p) => p.file !== '404.html');
  const meta = (html: string, re: RegExp) => re.exec(html)?.[1];

  it('every page has its own title, a description that fits, a canonical URL and a share card', () => {
    const titles = new Set<string>();
    const descriptions = new Set<string>();
    for (const p of indexable) {
      const title = meta(p.html, /<title>([^<]+)<\/title>/)!;
      const desc = meta(p.html, /<meta name="description" content="([^"]+)"/)!;
      expect(title, p.file).toBeTruthy();
      expect(title.length, `${p.file}: ${title}`).toBeLessThanOrEqual(70);
      expect(desc.length, `${p.file}: ${desc}`).toBeLessThanOrEqual(160);
      expect(titles.has(title), `duplicate title ${title}`).toBe(false);
      expect(descriptions.has(desc), `duplicate description on ${p.file}`).toBe(false);
      titles.add(title);
      descriptions.add(desc);
      const path = '/' + p.file.replace(/index\.html$/, '');
      expect(p.html, p.file).toContain(`<link rel="canonical" href="https://enumforge.dirkx.dev${path}" />`);
      expect(p.html, p.file).toContain('<meta property="og:image" content="https://enumforge.dirkx.dev/img/enumforge-banner.jpg" />');
      expect(p.html, p.file).toContain('<meta name="twitter:card" content="summary_large_image" />');
      expect(p.html.match(/<h1[ >]/g)?.length, `${p.file}: one h1`).toBe(1);
    }
  });

  it('the 404 page is not indexed', () => {
    expect(byFile.get('404.html')).toContain('<meta name="robots" content="noindex" />');
    expect(byFile.get('404.html')).not.toContain('rel="canonical"');
  });

  it('JSON-LD is valid JSON with a schema.org context', () => {
    for (const p of [...pages, { file: 'index.html', html: homeSeo(content).head }]) {
      for (const m of p.html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
        const data = JSON.parse(m[1]!);
        expect(data['@context'], p.file).toBe('https://schema.org');
      }
    }
  });

  it('each service page targets "<service> enumeration" and the port, and links to the tool', () => {
    for (const s of content.services) {
      const html = byFile.get(`services/${s.id}/index.html`)!;
      expect(html).toContain(`<h1>${s.name.replace(/&/g, '&amp;')} enumeration</h1>`);
      expect(html).toContain(`href="/#s=${s.id}"`);
      if (s.ports.length) expect(s.seo.title).toContain(String(s.ports[0]!.port));
      expect(s.seo.title.toLowerCase()).toMatch(/enumeration|internal services/);
      // the commands are on the page, with placeholders
      expect(html).toContain('class="code');
    }
  });

  it('the home page head and the sitemap cover every page', () => {
    expect(HOME.description.length).toBeLessThanOrEqual(160);
    const home = homeSeo(content);
    expect(home.head).toContain('<link rel="canonical" href="https://enumforge.dirkx.dev/" />');
    for (const s of content.services) expect(home.links).toContain(`href="/services/${s.id}/"`);
    const xml = sitemap(sitemapPaths(content), content.builtAt);
    for (const p of indexable) expect(xml, p.file).toContain(`<loc>https://enumforge.dirkx.dev/${p.file.replace(/index\.html$/, '')}</loc>`);
    expect(xml).toContain('<loc>https://enumforge.dirkx.dev/</loc>');
    expect(robots()).toContain('Sitemap: https://enumforge.dirkx.dev/sitemap.xml');
  });
});
