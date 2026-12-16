// Markdown → sanitized HTML, shared by the content and page builds.

import { marked } from 'marked';
import sanitizeHtml from 'sanitize-html';

export const SANITIZE: sanitizeHtml.IOptions = {
  allowedTags: [
    'p', 'br', 'strong', 'em', 'code', 'pre', 'a', 'ul', 'ol', 'li', 'blockquote', 'hr',
    'table', 'thead', 'tbody', 'tr', 'th', 'td', 'h2', 'h3', 'h4', 'h5', 'kbd', 'del',
  ],
  allowedAttributes: { a: ['href', 'title', 'rel'], th: ['align'], td: ['align'], h2: ['id'], h3: ['id'] },
  allowedSchemes: ['https', 'http', 'mailto'],
  allowedSchemesAppliedToAttributes: ['href'],
  transformTags: {
    // Outside links get rel=noopener; anchors and site links stay as they are.
    a: (tag, attribs) => ({
      tagName: tag,
      attribs: /^https?:/.test(attribs.href ?? '') ? { ...attribs, rel: 'noopener' } : attribs,
    }),
  },
};

/**
 * Static pages may also show images, but only our own (src starting with one "/"):
 * an outside image would be a network call to someone else's server.
 */
export const PAGE_SANITIZE: sanitizeHtml.IOptions = {
  ...SANITIZE,
  allowedTags: [...(SANITIZE.allowedTags as string[]), 'img'],
  allowedAttributes: { ...SANITIZE.allowedAttributes, img: ['src', 'alt', 'width', 'height'] },
  allowedSchemesAppliedToAttributes: ['href', 'src'],
  exclusiveFilter: (frame) => frame.tag === 'img' && !/^\/(?!\/)/.test(frame.attribs.src ?? ''),
};

export const block = (src: string, opts: sanitizeHtml.IOptions = SANITIZE) =>
  sanitizeHtml(marked.parse(src, { async: false, gfm: true }) as string, opts).trim();
export const inline = (src: string) => sanitizeHtml(marked.parseInline(src, { async: false, gfm: true }) as string, SANITIZE).trim();

export function slug(text: string): string {
  return text
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/&[a-z]+;/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/** Give every <h2> an id from its text; return the headings for a table of contents. */
export function addHeadingIds(html: string): { html: string; headings: { id: string; text: string }[] } {
  const headings: { id: string; text: string }[] = [];
  const out = html.replace(/<h2>([\s\S]*?)<\/h2>/g, (_, inner: string) => {
    const id = slug(inner);
    headings.push({ id, text: inner.replace(/<[^>]+>/g, '') });
    return `<h2 id="${id}">${inner}</h2>`;
  });
  return { html: out, headings };
}
