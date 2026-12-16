// Search and share metadata for every page: title, description, canonical URL,
// Open Graph / Twitter cards, JSON-LD, plus sitemap.xml and robots.txt.
// JSON-LD blocks are data (type="application/ld+json"), never executed.

/** Public origin of the site. Override with SITE_URL when deploying elsewhere. */
export const SITE_URL = (process.env.SITE_URL ?? 'https://enum-forge.netlify.app').replace(/\/$/, '');
export const SITE_NAME = 'EnumForge';
export const SHARE_IMAGE = { path: '/img/enumforge-banner.jpg', width: 1280, height: 720, alt: 'EnumForge: Enumerate. Discover. Exploit. Know your target.' };

export const HOME = {
  title: 'EnumForge: Service Enumeration Cheat Sheet & Command Builder',
  description:
    'Pick a port, enter the target, copy ready-to-run enumeration commands for SMB, FTP, SSH, DNS, LDAP, SNMP, MySQL, MSSQL and more. For OSCP, CPTS and pentests.',
};

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const abs = (path: string) => SITE_URL + path;

/** "<title> | EnumForge" when it fits in a search result (~70 chars), else the title alone. */
export function fullTitle(title: string): string {
  if (title.startsWith(SITE_NAME)) return title;
  const t = `${title} | ${SITE_NAME}`;
  return t.length <= 70 ? t : title;
}

/** A JSON-LD block. "<" is escaped so the data can never close the script element. */
export function jsonLd(data: object): string {
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
}

export interface HeadOptions {
  path: string;
  title: string;
  description: string;
  type?: 'website' | 'article';
  noindex?: boolean;
  modified?: string;
  ld?: object[];
}

/** Everything that goes in <head> after charset/viewport: title, meta, canonical, cards, JSON-LD. */
export function headTags(o: HeadOptions): string {
  const title = fullTitle(o.title);
  const url = abs(o.path);
  const img = abs(SHARE_IMAGE.path);
  const lines = [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(o.description)}" />`,
    o.noindex ? '<meta name="robots" content="noindex" />' : `<link rel="canonical" href="${url}" />`,
    `<meta property="og:site_name" content="${SITE_NAME}" />`,
    `<meta property="og:type" content="${o.type ?? 'website'}" />`,
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta property="og:description" content="${esc(o.description)}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${img}" />`,
    `<meta property="og:image:width" content="${SHARE_IMAGE.width}" />`,
    `<meta property="og:image:height" content="${SHARE_IMAGE.height}" />`,
    `<meta property="og:image:alt" content="${esc(SHARE_IMAGE.alt)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(title)}" />`,
    `<meta name="twitter:description" content="${esc(o.description)}" />`,
    `<meta name="twitter:image" content="${img}" />`,
    o.modified && o.type === 'article' ? `<meta property="article:modified_time" content="${esc(o.modified)}" />` : '',
    `<meta name="theme-color" content="#1c2b5a" />`,
    ...(o.ld ?? []).map(jsonLd),
  ];
  return lines.filter(Boolean).join('\n    ');
}

export function breadcrumbs(items: [string, string][]): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: abs(path) })),
  };
}

/** Structured data for the tool itself. */
export function homeLd(serviceNames: string[]): object[] {
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: SITE_NAME,
      url: abs('/'),
      description: HOME.description,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: SITE_NAME,
      url: abs('/'),
      applicationCategory: 'SecurityApplication',
      operatingSystem: 'Any (runs in the browser)',
      browserRequirements: 'Requires JavaScript',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      description: HOME.description,
      featureList: serviceNames.map((n) => `${n} enumeration commands`),
      image: abs(SHARE_IMAGE.path),
    },
  ];
}

export function sitemap(paths: string[], lastmod: string): string {
  const urls = paths
    .map((p) => `  <url><loc>${abs(p)}</loc><lastmod>${esc(lastmod)}</lastmod></url>`)
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function robots(): string {
  return `User-agent: *\nAllow: /\n\nSitemap: ${abs('/sitemap.xml')}\n`;
}
