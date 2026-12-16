import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { imapQuote, shq, urlPath } from '../src/lib/shell';

/** Ask a real bash what a quoted word expands to. */
function bashEcho(word: string): string {
  return execFileSync('bash', ['-c', `printf '%s' ${word}`]).toString();
}

describe('shq', () => {
  it('leaves plain values unquoted', () => {
    expect(shq('10.10.10.5')).toBe('10.10.10.5');
    expect(shq('alice')).toBe('alice');
    expect(shq('/usr/share/seclists')).toBe('/usr/share/seclists');
    expect(shq('example.lab/alice')).toBe('example.lab/alice');
    expect(shq('fe80::1')).toBe('fe80::1');
  });

  it('quotes the empty string', () => {
    expect(shq('')).toBe("''");
  });

  it("escapes single quotes as '\\''", () => {
    expect(shq("P@ss'w0rd!")).toBe("'P@ss'\\''w0rd!'");
  });

  const nasty = ["it's", '$(id)', '`id`', 'pa!ss', 'two words', "a'b\"c", '; rm -rf ~', '$HOME', '*', 'x\ny', '\\', '~root', '#x', '&&', ''];
  it.each(nasty)('round-trips %j through bash without expansion', (v) => {
    expect(bashEcho(shq(v))).toBe(v);
  });
});

describe('imapQuote', () => {
  it('wraps in double quotes and escapes \\ and "', () => {
    expect(imapQuote('Winter2026!')).toBe('"Winter2026!"');
    expect(imapQuote('a"b\\c')).toBe('"a\\"b\\\\c"');
  });
});

describe('urlPath', () => {
  it('encodes spaces as %20 and keeps slashes', () => {
    expect(urlPath('Sent Items')).toBe('Sent%20Items');
    expect(urlPath('INBOX/Old Mail')).toBe('INBOX/Old%20Mail');
  });
  it('leaves no shell metacharacters', () => {
    expect(urlPath("it's (old)!")).toBe('it%27s%20%28old%29%21');
  });
});
