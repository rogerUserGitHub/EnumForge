// The only place raw HTML is rendered. Its input is sanitized at build time
// (scripts/build-content.ts); nothing typed by the user ever reaches it.

export function Html({ html, inline, className }: { html: string; inline?: boolean; className?: string }) {
  const Tag = inline ? 'span' : 'div';
  return <Tag className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}
