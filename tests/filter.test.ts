import { describe, expect, it } from 'vitest';
import contentJson from '../src/generated/content.json';
import { availableTags, recommendTool, hiddenReason, serviceForQuery, toolViews, visibleServices, visibleTools } from '../src/lib/filter';
import { buildOutput } from '../src/lib/output';
import { initialState, reducer, type AppState } from '../src/lib/state';
import type { Content } from '../src/schema';

const content = contentJson as unknown as Content;
const svc = (id: string) => content.services.find((s) => s.id === id)!;
const step = (s: string, st: string) => svc(s).steps.find((x) => x.id === st)!;

describe('service search and category', () => {
  it('finds by port, name and alias', () => {
    const ids = (q: string) => visibleServices(content.services, q, 'all').map((s) => s.id);
    expect(ids('445')).toEqual(['smb']);
    expect(ids('imap')).toContain('imap');
    expect(ids('imap')).not.toContain('smb');
    expect(ids('samba')).toEqual(['smb']);
    expect(ids('dovecot')).toContain('imap');
    expect(ids('evil-winrm')).toEqual(['winrm']);
  });

  it('Enter on a port or a unique match selects that service', () => {
    expect(serviceForQuery(content.services, '445')).toBe('smb');
    expect(serviceForQuery(content.services, '139')).toBe('smb');
    expect(serviceForQuery(content.services, '993')).toBe('imap');
    expect(serviceForQuery(content.services, 'cifs')).toBe('smb');
    expect(serviceForQuery(content.services, '9999')).toBeUndefined();
  });

  it('category narrows the buttons without touching the selection', () => {
    let s = reducer(initialState(), { type: 'toggleService', id: 'smb' });
    s = reducer(s, { type: 'setCategory', value: 'mail' });
    const shown = visibleServices(content.services, s.search, s.category);
    expect(shown.map((x) => x.id)).toContain('imap');
    expect(shown.every((x) => x.category === 'mail')).toBe(true);
    expect(s.selected).toEqual(['smb']);
  });
});

describe('step filtering', () => {
  const f = (o: Partial<Parameters<typeof hiddenReason>[1]> = {}) => ({ what: [], auth: 'anon' as const, oscpSafe: false, ...o });

  it('auth mode collapses steps that need another mode', () => {
    expect(hiddenReason(step('smb', 'list-shares'), f(), content.tools)).toBeNull();
    expect(hiddenReason(step('smb', 'where-else'), f(), content.tools)).toBe('auth');
    expect(hiddenReason(step('smb', 'where-else'), f({ auth: 'creds' }), content.tools)).toBeNull();
    expect(hiddenReason(step('smb', 'list-shares'), f({ auth: 'creds' }), content.tools)).toBe('auth');
  });

  it('"What" collapses steps without a matching tag (OR)', () => {
    expect(hiddenReason(step('smb', 'scan'), f({ what: ['anon'] }), content.tools)).toBe('what');
    expect(hiddenReason(step('smb', 'scan'), f({ what: ['anon', 'scan'] }), content.tools)).toBeNull();
  });

  it('OSCP-safe hides Metasploit and exploiting NSE scripts, with a reason', () => {
    const views = toolViews(step('smb', 'scan'), true, content.tools);
    expect(views.find((v) => v.tool === 'msfconsole')?.hidden).toMatch(/one exam machine/);
    expect(views.find((v) => v.tool === 'nmap')?.hidden).toBeUndefined();
    const ftpScan = toolViews(step('ftp', 'scan'), true, content.tools).find((v) => v.tool === 'nmap')!;
    expect(ftpScan.commands.filter((c) => c.hidden).length).toBe(1);
    expect(toolViews(step('smb', 'scan'), false, content.tools).every((v) => !v.hidden)).toBe(true);
  });

  it('collapsed steps stay in the model (not removed)', () => {
    const s = reducer(initialState(), { type: 'setServices', ids: ['smb'] });
    const m = buildOutput(content, s);
    expect(m.services[0]!.steps.length).toBe(svc('smb').steps.length);
    expect(m.services[0]!.steps.filter((x) => x.hidden === 'auth').length).toBeGreaterThan(0);
  });
});

describe('one service at a time', () => {
  const base = (id = 'smb'): AppState => {
    let s = reducer(initialState(), { type: 'setServices', ids: [id] });
    s = reducer(s, { type: 'setInput', field: 'target', value: '10.10.10.5' });
    return s;
  };

  it('a port override shows up in the commands', () => {
    const s = reducer(base('ftp'), { type: 'setPort', service: 'ftp', value: '2121' });
    expect(buildOutput(content, s).services[0]!.steps[0]!.tabs[0]!.commands[0]!.text).toContain('-p 2121');
  });

  it('a preferred tool becomes the default tab where offered', () => {
    const s = reducer(base(), { type: 'preferTool', tool: 'smbmap' });
    const smb = buildOutput(content, s).services[0]!;
    expect(smb.steps.find((x) => x.step.id === 'list-shares')!.active).toBe('smbmap');
    expect(smb.steps.find((x) => x.step.id === 'rpc')!.active).toBe('rpcclient');
  });
});

describe('not applicable', () => {
  const svc = (id: string) => content.services.find((s) => s.id === id)!;

  it('availableTags: only tags the service has steps for, under this auth mode', () => {
    const dns = availableTags(svc('dns'), 'anon');
    expect(dns.has('scan')).toBe(true);
    expect(dns.has('upload')).toBe(false);
    expect(dns.has('config')).toBe(true);
    expect(availableTags(svc('internal-services'), 'anon').has('config')).toBe(false);
    // POP3 login steps need credentials
    expect(availableTags(svc('pop3'), 'anon').has('download')).toBe(false);
    expect(availableTags(svc('pop3'), 'creds').has('download')).toBe(true);
  });

  it('visibleTools: tools of visible steps only', () => {
    let s = reducer(initialState(), { type: 'setServices', ids: ['smb'] });
    expect(visibleTools(buildOutput(content, s)).has('smbmap')).toBe(true);
    s = reducer(s, { type: 'toggleWhat', tag: 'scan' });
    const shown = visibleTools(buildOutput(content, s));
    expect(shown.has('nmap')).toBe(true);
    expect(shown.has('smbmap')).toBe(false);
  });

  it('recommendTool: the tool covering most visible steps; ranges count range-capable commands only', () => {
    let s = reducer(initialState(), { type: 'setServices', ids: ['smb'] });
    const rec = recommendTool(buildOutput(content, s), false)!;
    expect(rec.total).toBeGreaterThan(0);
    expect(rec.covered).toBeLessThanOrEqual(rec.total);
    s = reducer(s, { type: 'toggleWhat', tag: 'scan' });
    expect(recommendTool(buildOutput(content, s), false)!.tool).toBe('nmap');
    // On a range, only commands marked cidr count: nxc smb works on a /24
    s = reducer(s, { type: 'setInput', field: 'target', value: '10.10.10.0/24' });
    const r = recommendTool(buildOutput(content, s), true)!;
    expect(r.range).toBe(true);
    expect(r.tool).toBe('nxc');
  });
});
