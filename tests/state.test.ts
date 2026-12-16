import { describe, expect, it } from 'vitest';
import { applyFragment, initialState, parseFragment, reducer, serializeFragment, type AppState } from '../src/lib/state';
import { loadState, saveState } from '../src/lib/storage';

const withSecrets = (): AppState => {
  let s = initialState();
  s = reducer(s, { type: 'setServices', ids: ['smb', 'ftp'] });
  s = reducer(s, { type: 'setAuth', value: 'creds' });
  s = reducer(s, { type: 'setInput', field: 'target', value: '10.10.10.5' });
  s = reducer(s, { type: 'setInput', field: 'user', value: 'alice' });
  s = reducer(s, { type: 'setInput', field: 'pass', value: 'S3cretPassw0rd' });
  s = reducer(s, { type: 'setInput', field: 'passlist', value: 'secret-list.txt' });
  s = reducer(s, { type: 'setInput', field: 'hash', value: 'aad3b435b51404eeaad3b435b51404ee' });
  return s;
};

describe('reducer', () => {
  it('toggles services', () => {
    let s = reducer(initialState(), { type: 'toggleService', id: 'smb' });
    expect(s.selected).toEqual(['smb']);
    s = reducer(s, { type: 'toggleService', id: 'smb' });
    expect(s.selected).toEqual([]);
  });

  it('selects one service at a time', () => {
    let s = reducer(initialState(), { type: 'toggleService', id: 'smb' });
    s = reducer(s, { type: 'toggleService', id: 'ftp' });
    expect(s.selected).toEqual(['ftp']);
    s = reducer(s, { type: 'addService', id: 'imap' });
    expect(s.selected).toEqual(['imap']);
    expect(reducer(s, { type: 'setServices', ids: ['smb', 'ftp'] }).selected).toEqual(['smb']);
  });

  it('an old link with several services keeps the first', () => {
    expect(applyFragment(initialState(), parseFragment('s=smb,ftp'), new Set(['smb', 'ftp'])).selected).toEqual(['smb']);
  });

  it('"What" toggles, and All clears', () => {
    let s = reducer(initialState(), { type: 'toggleWhat', tag: 'login' });
    s = reducer(s, { type: 'toggleWhat', tag: 'anon' });
    expect(s.what).toEqual(['anon', 'login']);
    s = reducer(s, { type: 'toggleWhat', tag: 'all' });
    expect(s.what).toEqual([]);
  });

  it('clearAll wipes inputs but keeps the selection', () => {
    const s = reducer(withSecrets(), { type: 'clearAll' });
    expect(s.inputs.target).toBe('');
    expect(s.inputs.pass).toBe('');
    expect(s.selected).toEqual(['smb']);
  });

  it('only one preferred tool at a time', () => {
    let s = reducer(initialState(), { type: 'preferTool', tool: 'nxc' });
    s = reducer(s, { type: 'setTab', key: 'smb.connect', tool: 'smbclient' });
    s = reducer(s, { type: 'preferTool', tool: 'smbmap' });
    expect(s.preferredTools).toEqual(['smbmap']);
    expect(s.tabs).toEqual({});
    expect(reducer(s, { type: 'unpreferTool', tool: 'smbmap' }).preferredTools).toEqual([]);
    expect(parseFragment('tools=nxc,smbmap').preferredTools).toEqual(['nxc']);
  });
});

describe('fragment', () => {
  it('round-trips the shareable state', () => {
    let s = withSecrets();
    s = reducer(s, { type: 'toggleWhat', tag: 'anon' });
    s = reducer(s, { type: 'setPort', service: 'smb', value: '139' });
    s = reducer(s, { type: 'setTab', key: 'smb.connect', tool: 'nxc' });
    const frag = serializeFragment(s);
    expect(frag).toBe('s=smb&what=anon&auth=creds&port=smb:139&tab=smb.connect:nxc');
    const back = applyFragment(initialState(), parseFragment('#' + frag), new Set(['smb', 'ftp']));
    expect(back.selected).toEqual(['smb']);
    expect(back.what).toEqual(['anon']);
    expect(back.auth).toBe('creds');
    expect(back.ports).toEqual({ smb: '139' });
    expect(back.tabs).toEqual({ 'smb.connect': 'nxc' });
  });

  it('never contains the password, password list or hash, even with "include target"', () => {
    let s = withSecrets();
    s = reducer(s, { type: 'setPassMode', value: 'list' });
    s = reducer(s, { type: 'setIncludeTarget', value: true });
    const frag = serializeFragment(s);
    expect(frag).toContain('t=10.10.10.5');
    expect(frag).toContain('u=alice');
    expect(frag).not.toContain('S3cret');
    expect(frag).not.toContain('secret-list');
    expect(frag).not.toContain('aad3b435');
  });

  it('leaves the target out unless asked', () => {
    expect(serializeFragment(withSecrets())).not.toContain('10.10.10.5');
  });

  it('accepts a bare #smb and drops unknown or malformed values', () => {
    expect(parseFragment('#smb').selected).toEqual(['smb']);
    const f = parseFragment('s=smb,<x>&what=anon,evil&auth=root&port=smb:abc');
    expect(f.selected).toEqual(['smb']);
    expect(f.what).toEqual(['anon']);
    expect(f.auth).toBeUndefined();
    expect(f.ports).toBeUndefined();
    expect(applyFragment(initialState(), parseFragment('s=smb,nope'), new Set(['smb'])).selected).toEqual(['smb']);
  });
});

describe('storage', () => {
  it('never writes the password, password list or hash', () => {
    saveState(withSecrets());
    const all = JSON.stringify({ ...window.sessionStorage }) + JSON.stringify({ ...window.localStorage });
    expect(all).toContain('10.10.10.5');
    expect(all).not.toContain('S3cret');
    expect(all).not.toContain('secret-list');
    expect(all).not.toContain('aad3b435');
  });

  it('restores what it saved', () => {
    let s = withSecrets();
    s = reducer(s, { type: 'setOscpSafe', value: true });
    saveState(s);
    const back = loadState(initialState());
    expect(back.inputs.target).toBe('10.10.10.5');
    expect(back.inputs.user).toBe('alice');
    expect(back.inputs.pass).toBe('');
    expect(back.oscpSafe).toBe(true);
  });

  it('survives garbage in storage', () => {
    window.localStorage.setItem('enumforge:settings', '{not json');
    window.sessionStorage.setItem('enumforge:session', JSON.stringify({ inputs: { target: 42 }, auth: 'root' }));
    const s = loadState(initialState());
    expect(s.inputs.target).toBe('');
    expect(s.auth).toBe('anon');
  });
});
