// AppState, the reducer and URL-fragment (de)serialisation. Pure.

import { AUTH_MODES, TAGS, type AuthMode, type Category, type Tag } from '../schema';

export interface Inputs {
  target: string;
  domain: string;
  user: string;
  userlist: string;
  pass: string;
  passlist: string;
  hash: string;
  lhost: string;
  seclists: string;
  outdir: string;
}

export interface Prefs {
  impacket: 'kali' | 'py';
  nxc: 'nxc' | 'netexec';
  freerdp: 'xfreerdp' | 'xfreerdp3';
  mongo: 'mongosh' | 'mongo';
  odat: 'odat' | './odat.py';
  spray: 'nxc' | 'hydra';
}

export interface ShowToggles {
  explanations: boolean;
  comments: boolean;
  expected: boolean;
}

export type UserMode = 'single' | 'list';
export type PassMode = 'single' | 'list' | 'empty';

export interface AppState {
  selected: string[];
  search: string;
  category: Category | 'all';
  /** Empty = All. */
  what: Tag[];
  auth: AuthMode;
  userMode: UserMode;
  passMode: PassMode;
  inputs: Inputs;
  /** Per-service port overrides (raw text, validated where used). */
  ports: Record<string, string>;
  /** Most recently preferred first. */
  preferredTools: string[];
  /** Explicit tab choice per step: "service.step" → tool id. */
  tabs: Record<string, string>;
  show: ShowToggles;
  oscpSafe: boolean;
  prefs: Prefs;
  includeTargetInLink: boolean;
}

export const SECLISTS_OPTIONS = ['/usr/share/seclists', '/usr/share/wordlists/seclists'] as const;

export const EMPTY_INPUTS: Inputs = {
  target: '',
  domain: '',
  user: '',
  userlist: '',
  pass: '',
  passlist: '',
  hash: '',
  lhost: '',
  seclists: SECLISTS_OPTIONS[0],
  outdir: '',
};

export const DEFAULT_PREFS: Prefs = {
  impacket: 'kali',
  nxc: 'nxc',
  freerdp: 'xfreerdp',
  mongo: 'mongosh',
  odat: 'odat',
  spray: 'nxc',
};

export function initialState(): AppState {
  return {
    selected: [],
    search: '',
    category: 'all',
    what: [],
    auth: 'anon',
    userMode: 'single',
    passMode: 'single',
    inputs: { ...EMPTY_INPUTS },
    ports: {},
    preferredTools: [],
    tabs: {},
    show: { explanations: true, comments: true, expected: true },
    oscpSafe: false,
    prefs: { ...DEFAULT_PREFS },
    includeTargetInLink: false,
  };
}

export type Action =
  | { type: 'toggleService'; id: string }
  | { type: 'addService'; id: string }
  | { type: 'setServices'; ids: string[] }
  | { type: 'clearServices' }
  | { type: 'setSearch'; value: string }
  | { type: 'setCategory'; value: Category | 'all' }
  | { type: 'toggleWhat'; tag: Tag | 'all' }
  | { type: 'setAuth'; value: AuthMode }
  | { type: 'setUserMode'; value: UserMode }
  | { type: 'setPassMode'; value: PassMode }
  | { type: 'setInput'; field: keyof Inputs; value: string }
  | { type: 'setPort'; service: string; value: string }
  | { type: 'preferTool'; tool: string }
  | { type: 'unpreferTool'; tool: string }
  | { type: 'setTab'; key: string; tool: string }
  | { type: 'setShow'; key: keyof ShowToggles; value: boolean }
  | { type: 'setOscpSafe'; value: boolean }
  | { type: 'setPref'; key: keyof Prefs; value: string }
  | { type: 'setIncludeTarget'; value: boolean }
  | { type: 'clearAll' }
  | { type: 'merge'; patch: Partial<AppState> };

export function reducer(state: AppState, a: Action): AppState {
  switch (a.type) {
    // One service at a time: picking another replaces the selection.
    case 'toggleService':
      return { ...state, selected: state.selected.includes(a.id) ? [] : [a.id] };
    case 'addService':
      return { ...state, selected: [a.id] };
    case 'setServices':
      return { ...state, selected: a.ids.slice(0, 1) };
    case 'clearServices':
      return { ...state, selected: [] };
    case 'setSearch':
      return { ...state, search: a.value };
    case 'setCategory':
      return { ...state, category: a.value };
    case 'toggleWhat': {
      if (a.tag === 'all') return { ...state, what: [] };
      const what = state.what.includes(a.tag) ? state.what.filter((t) => t !== a.tag) : [...state.what, a.tag];
      return { ...state, what: TAGS.filter((t) => what.includes(t)) };
    }
    case 'setAuth':
      return { ...state, auth: a.value };
    case 'setUserMode':
      return { ...state, userMode: a.value };
    case 'setPassMode':
      return { ...state, passMode: a.value };
    case 'setInput':
      return { ...state, inputs: { ...state.inputs, [a.field]: a.value } };
    case 'setPort': {
      const ports = { ...state.ports };
      if (a.value === '') delete ports[a.service];
      else ports[a.service] = a.value;
      return { ...state, ports };
    }
    case 'preferTool':
      // One preferred tool at a time. It overrides earlier per-step tab clicks.
      return { ...state, preferredTools: [a.tool], tabs: {} };
    case 'unpreferTool':
      return { ...state, preferredTools: state.preferredTools.filter((t) => t !== a.tool) };
    case 'setTab':
      return { ...state, tabs: { ...state.tabs, [a.key]: a.tool } };
    case 'setShow':
      return { ...state, show: { ...state.show, [a.key]: a.value } };
    case 'setOscpSafe':
      return { ...state, oscpSafe: a.value };
    case 'setPref':
      return { ...state, prefs: { ...state.prefs, [a.key]: a.value } };
    case 'setIncludeTarget':
      return { ...state, includeTargetInLink: a.value };
    case 'clearAll':
      // Clears what was typed. Keeps the selection, filters and preferences.
      return { ...state, inputs: { ...EMPTY_INPUTS, seclists: state.inputs.seclists }, ports: {}, userMode: 'single', passMode: 'single' };
    case 'merge':
      return { ...state, ...a.patch };
  }
}

// ── URL fragment ─────────────────────────────────────────────────────────────
// Shareable state only. Never the password, password list or hash; the target
// and user only when the user ticks "include target in link".

const ID = /^[a-z0-9-]+$/;

export function serializeFragment(s: AppState): string {
  const p: string[] = [];
  const add = (k: string, v: string) => p.push(`${k}=${encodeURIComponent(v).replace(/%2C/g, ',').replace(/%3A/g, ':')}`);
  if (s.selected.length) add('s', s.selected.join(','));
  if (s.what.length) add('what', s.what.join(','));
  if (s.auth !== 'anon') add('auth', s.auth);
  if (s.preferredTools.length) add('tools', s.preferredTools.join(','));
  const ports = Object.entries(s.ports).filter(([, v]) => /^\d{1,5}$/.test(v));
  if (ports.length) add('port', ports.map(([k, v]) => `${k}:${v}`).join(','));
  const tabs = Object.entries(s.tabs);
  if (tabs.length) add('tab', tabs.map(([k, v]) => `${k}:${v}`).join(','));
  if (s.includeTargetInLink) {
    if (s.inputs.target) add('t', s.inputs.target);
    if (s.userMode === 'single' && s.inputs.user) add('u', s.inputs.user);
  }
  return p.join('&');
}

/** Parse a fragment (with or without '#'). Unknown or malformed values are dropped. */
export type ParsedFragment = Partial<Omit<AppState, 'inputs'>> & { inputs?: Partial<Inputs> };

export function parseFragment(fragment: string): ParsedFragment {
  const raw = fragment.replace(/^#/, '');
  const out: ParsedFragment = {};
  if (!raw) return out;
  // A bare "#smb" (from the Ports page) selects that service.
  if (ID.test(raw)) return { selected: [raw] };
  const q = new URLSearchParams(raw);
  const list = (k: string) => (q.get(k) ?? '').split(',').map((x) => x.trim()).filter(Boolean);
  const pairs = (k: string) =>
    list(k)
      .map((x) => x.split(':'))
      .filter((kv): kv is [string, string] => kv.length === 2 && !!kv[0] && !!kv[1]);

  const s = list('s').filter((x) => ID.test(x));
  if (s.length) out.selected = [...new Set(s)];
  const what = list('what').filter((x): x is Tag => (TAGS as readonly string[]).includes(x));
  if (what.length) out.what = what;
  const auth = q.get('auth');
  if (auth && (AUTH_MODES as readonly string[]).includes(auth)) out.auth = auth as AuthMode;
  const tools = list('tools').filter((x) => ID.test(x));
  if (tools.length) out.preferredTools = tools.slice(0, 1);
  const ports = pairs('port').filter(([k, v]) => ID.test(k) && /^\d{1,5}$/.test(v));
  if (ports.length) out.ports = Object.fromEntries(ports);
  const tabs = pairs('tab').filter(([k, v]) => /^[a-z0-9-]+\.[a-z0-9-]+$/.test(k) && ID.test(v));
  if (tabs.length) out.tabs = Object.fromEntries(tabs);
  const t = q.get('t');
  const u = q.get('u');
  if (t || u) {
    const inputs: Partial<Inputs> = {};
    if (t) inputs.target = t.slice(0, 255);
    if (u) inputs.user = u.slice(0, 255);
    out.inputs = inputs;
    out.includeTargetInLink = true;
  }
  return out;
}

/** Apply a parsed fragment on top of a state, keeping only known service ids. */
export function applyFragment(state: AppState, frag: ParsedFragment, knownIds: Set<string>): AppState {
  const { inputs, ...rest } = frag;
  const next: AppState = { ...state, ...rest };
  if (frag.selected) {
    // An in-page anchor (#smb-connect) is not a selection: keep the current one.
    const known = frag.selected.filter((id) => knownIds.has(id));
    // One service at a time: an older link with several keeps the first.
    next.selected = known.length ? known.slice(0, 1) : state.selected;
  }
  if (inputs) next.inputs = { ...state.inputs, ...inputs };
  return next;
}
