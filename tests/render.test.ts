import { describe, expect, it } from 'vitest';
import { checkTemplate, render, renderText, TemplateError, type RenderContext } from '../src/lib/render';

const ctx = (vars: RenderContext['vars'] = {}, flags: RenderContext['flags'] = {}, interactive = false): RenderContext => ({
  vars,
  flags,
  interactive,
});

describe('variables', () => {
  it('inserts values through shq', () => {
    expect(renderText('nxc smb {{target}} -p {{pass}}', ctx({ target: '10.10.10.5', pass: "it's" }))).toBe(
      "nxc smb 10.10.10.5 -p 'it'\\''s'",
    );
  });

  it('renders a missing value as a <var> placeholder segment', () => {
    const segs = render('ftp {{target}}', ctx());
    expect(segs).toEqual([
      { t: 'text', v: 'ftp ' },
      { t: 'ph', v: '<target>', name: 'target' },
    ]);
  });

  it('renders an empty value as an empty shell word', () => {
    expect(renderText("-p {{pass}}", ctx({ pass: '' }))).toBe("-p ''");
  });

  it('does not quote in interactive lines', () => {
    expect(renderText('USER {{user}}', ctx({ user: 'a b' }, {}, true))).toBe('USER a b');
  });

  it('renders hints as placeholders', () => {
    expect(renderText('smbclient //{{target}}/{{?share}}', ctx({ target: 'h' }))).toBe('smbclient //h/<share>');
  });

  it('resolves tool names from preferences', () => {
    expect(renderText('{{tool.nxc}} smb', ctx({ 'tool.nxc': 'netexec' }))).toBe('netexec smb');
    expect(renderText('{{tool.impacket.wmiexec}}', ctx({ 'tool.impacket': 'kali' }))).toBe('impacket-wmiexec');
    expect(renderText('{{tool.impacket.wmiexec}}', ctx({ 'tool.impacket': 'py' }))).toBe('wmiexec.py');
  });
});

describe('sections', () => {
  const t = '{{#userlist}}-L {{userlist}}{{/userlist}}{{^userlist}}-l {{user}}{{/userlist}}';
  it('renders {{#x}} when the flag is on', () => {
    expect(renderText(t, ctx({ userlist: 'users.txt', user: 'alice' }, { userlist: true }))).toBe('-L users.txt');
  });
  it('renders {{^x}} when the flag is off', () => {
    expect(renderText(t, ctx({ userlist: 'users.txt', user: 'alice' }, { userlist: false }))).toBe('-l alice');
  });
  it('falls back to "value is non-empty" for value sections', () => {
    const d = '{{#domain}} -d {{domain}}{{/domain}}';
    expect(renderText(d, ctx({ domain: 'example.lab' }))).toBe(' -d example.lab');
    expect(renderText(d, ctx({}))).toBe('');
  });
  it('supports nesting', () => {
    expect(renderText('{{#a}}A{{#b}}B{{/b}}{{/a}}', ctx({}, { a: true, b: true }))).toBe('AB');
  });
  it('rejects unbalanced sections', () => {
    expect(() => render('{{#a}}x', ctx())).toThrow(TemplateError);
    expect(() => render('x{{/a}}', ctx())).toThrow(TemplateError);
  });
});

describe('filters', () => {
  it("smbcreds: user%pass, quoted as one word", () => {
    expect(renderText('-U {{pass|smbcreds}}', ctx({ user: 'alice', pass: "pa'ss" }))).toBe("-U 'alice%pa'\\''ss'");
    expect(renderText('-U {{pass|smbcreds}}', ctx({ user: 'alice', pass: 'x' }))).toBe('-U alice%x');
  });
  it('smbcreds with a missing value shows placeholders', () => {
    expect(renderText('-U {{pass|smbcreds}}', ctx({ user: 'alice' }))).toBe('-U alice%<pass>');
  });
  it('mysqlglued: -p<pass> with no space', () => {
    expect(renderText('mysql {{pass|mysqlglued}}', ctx({ pass: 'S3cret' }))).toBe('mysql -pS3cret');
    expect(renderText('mysql {{pass|mysqlglued}}', ctx({ pass: 'a b' }))).toBe("mysql -p'a b'");
  });
  it('imap: quoted string', () => {
    expect(renderText('a1 LOGIN {{user}} {{pass|imap}}', ctx({ user: 'alice', pass: 'W"x' }, {}, true))).toBe(
      'a1 LOGIN alice "W\\"x"',
    );
  });
  it('urlpath: spaces → %20', () => {
    expect(renderText('imaps://h/{{folder|urlpath}}', ctx({ folder: 'Sent Items' }))).toBe('imaps://h/Sent%20Items');
  });
  it('basedn: domain → DC=…,DC=…', () => {
    expect(renderText('-b {{domain|basedn}}', ctx({ domain: 'example.lab' }))).toBe('-b DC=example,DC=lab');
    expect(renderText('-b {{domain|basedn}}', ctx({}))).toBe('-b <basedn>');
  });
  it('rejects an unknown filter', () => {
    expect(() => render('{{pass|nope}}', ctx({ pass: 'x' }))).toThrow(TemplateError);
  });
});

describe('partials', () => {
  const base = { target: '10.10.10.5', user: 'alice', pass: 'x y', userlist: 'users.txt', passlist: 'pass.txt', hash: 'aad3b435b51404eeaad3b435b51404ee', domain: 'example.lab' };
  const f = (o: Partial<Record<string, boolean>>) => ({ userlist: false, passlist: false, hash: false, ...o }) as Record<string, boolean>;

  it('nxc_creds: single, lists, hash', () => {
    expect(renderText('{{> nxc_creds}}', ctx(base, f({})))).toBe("-u alice -p 'x y'");
    expect(renderText('{{> nxc_creds}}', ctx(base, f({ userlist: true, passlist: true })))).toBe('-u users.txt -p pass.txt');
    expect(renderText('{{> nxc_creds}}', ctx(base, f({ hash: true })))).toBe('-u alice -H aad3b435b51404eeaad3b435b51404ee');
  });
  it('hydra_creds: -l/-L and -p/-P', () => {
    expect(renderText('{{> hydra_creds}}', ctx(base, f({})))).toBe("-l alice -p 'x y'");
    expect(renderText('{{> hydra_creds}}', ctx(base, f({ userlist: true, passlist: true })))).toBe('-L users.txt -P pass.txt');
  });
  it('impacket_target: DOMAIN/user:pass@host and -hashes', () => {
    expect(renderText('{{> impacket_target}}', ctx(base, f({})))).toBe("example.lab/alice:'x y'@10.10.10.5");
    expect(renderText('{{> impacket_target}}', ctx(base, f({ hash: true })))).toBe(
      'example.lab/alice@10.10.10.5 -hashes :aad3b435b51404eeaad3b435b51404ee',
    );
  });
  it('smbclient_creds: -U user%pass and --pw-nt-hash', () => {
    expect(renderText('{{> smbclient_creds}}', ctx(base, f({})))).toBe("-U 'alice%x y'");
    expect(renderText('{{> smbclient_creds}}', ctx(base, f({ hash: true })))).toBe(
      '--pw-nt-hash -U alice%aad3b435b51404eeaad3b435b51404ee',
    );
  });
  it('evilwinrm_creds', () => {
    expect(renderText('{{> evilwinrm_creds}}', ctx(base, f({})))).toBe("-u alice -p 'x y'");
    expect(renderText('{{> evilwinrm_creds}}', ctx(base, f({ hash: true })))).toBe('-u alice -H aad3b435b51404eeaad3b435b51404ee');
  });
  it('rejects an unknown partial', () => {
    expect(() => render('{{> nope}}', ctx())).toThrow(TemplateError);
  });
});

describe('checkTemplate (build-time validation)', () => {
  it('accepts known variables, flags, filters, partials and hints', () => {
    expect(checkTemplate('{{tool.nxc}} smb {{target}} {{> nxc_creds}}{{#defaultport}}x{{/defaultport}} {{?share}} {{pass|smbcreds}} {{tool.impacket.psexec}}')).toEqual([]);
  });
  it('reports an unknown variable', () => {
    expect(checkTemplate('ftp {{tagret}}')).toEqual(['unknown variable {{tagret}}']);
  });
  it('reports unknown sections, filters and partials', () => {
    expect(checkTemplate('{{#nope}}x{{/nope}}')).toEqual(['unknown section {{#nope}}']);
    expect(checkTemplate('{{pass|nope}}')).toEqual(['unknown filter |nope']);
    expect(checkTemplate('{{> nope}}')).toEqual(['unknown partial {{> nope}}']);
  });
  it('reports a parse error', () => {
    expect(checkTemplate('{{#a}}x')[0]).toMatch(/unclosed/);
  });
});
