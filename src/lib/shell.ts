// Shell quoting and the value filters used inside command templates.
// Pure functions, no DOM, no React.

/** Characters that never need quoting in bash when they appear in a word. */
const SAFE = /^[A-Za-z0-9_@%+=:,./-]+$/;

/**
 * Quote a value for bash. Plain values (IPs, simple names, paths) stay bare so
 * the output stays readable; anything else is single-quoted, with embedded
 * single quotes written as '\''. The empty string becomes ''.
 */
export function shq(value: string): string {
  if (value === '') return "''";
  if (SAFE.test(value)) return value;
  return "'" + value.replace(/'/g, "'\\''") + "'";
}

/** IMAP quoted string (RFC 3501): wrap in double quotes, escape \ and ". */
export function imapQuote(value: string): string {
  return '"' + value.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
}

/**
 * Percent-encode a value for use in a URL path (curl imap://host/<folder>).
 * Slashes are kept so nested folders work. The result contains no shell
 * metacharacters, so it never needs quoting afterwards.
 */
export function urlPath(value: string): string {
  return value
    .split('/')
    .map((part) =>
      encodeURIComponent(part).replace(/[!'()*~]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase()),
    )
    .join('/');
}
