// sessionStorage / localStorage, always inside try/catch (private mode, quota,
// disabled storage). Password, password list and NT hash are never written.

import { AUTH_MODES } from '../schema';
import { DEFAULT_PREFS, type AppState, type Inputs, type Prefs, type ShowToggles } from './state';

const SESSION_KEY = 'enumforge:session';
const LOCAL_KEY = 'enumforge:settings';

/** Fields kept for the tab's lifetime. Never pass, passlist or hash. */
export const SESSION_FIELDS = ['target', 'domain', 'user', 'userlist', 'lhost', 'outdir'] as const satisfies readonly (keyof Inputs)[];

interface SessionData {
  inputs: Partial<Pick<Inputs, (typeof SESSION_FIELDS)[number]>>;
  auth?: AppState['auth'];
  userMode?: AppState['userMode'];
}

interface LocalData {
  show?: Partial<ShowToggles>;
  oscpSafe?: boolean;
  prefs?: Partial<Prefs>;
  preferredTools?: string[];
  seclists?: string;
}

function read<T>(store: () => Storage, key: string): T | undefined {
  try {
    const raw = store().getItem(key);
    return raw ? (JSON.parse(raw) as T) : undefined;
  } catch {
    return undefined;
  }
}

function write(store: () => Storage, key: string, value: unknown): void {
  try {
    store().setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable: settings just don't persist */
  }
}

const session = () => window.sessionStorage;
const local = () => window.localStorage;

export function sessionSnapshot(s: AppState): SessionData {
  const inputs: SessionData['inputs'] = {};
  for (const f of SESSION_FIELDS) if (s.inputs[f]) inputs[f] = s.inputs[f];
  return { inputs, auth: s.auth, userMode: s.userMode };
}

export function localSnapshot(s: AppState): LocalData {
  return { show: s.show, oscpSafe: s.oscpSafe, prefs: s.prefs, preferredTools: s.preferredTools, seclists: s.inputs.seclists };
}

export function saveState(s: AppState): void {
  write(session, SESSION_KEY, sessionSnapshot(s));
  write(local, LOCAL_KEY, localSnapshot(s));
}

const str = (v: unknown): v is string => typeof v === 'string' && v.length < 512;

/** Merge stored settings into a state. Anything unexpected is ignored. */
export function loadState(base: AppState): AppState {
  const next: AppState = { ...base, inputs: { ...base.inputs }, show: { ...base.show }, prefs: { ...base.prefs } };
  const l = read<LocalData>(local, LOCAL_KEY);
  if (l) {
    if (l.show) for (const k of ['explanations', 'comments', 'expected'] as const) if (typeof l.show[k] === 'boolean') next.show[k] = l.show[k]!;
    if (typeof l.oscpSafe === 'boolean') next.oscpSafe = l.oscpSafe;
    if (l.prefs) {
      for (const k of Object.keys(DEFAULT_PREFS) as (keyof Prefs)[]) {
        if (str(l.prefs[k])) (next.prefs as unknown as Record<string, string>)[k] = l.prefs[k]!;
      }
    }
    if (Array.isArray(l.preferredTools)) next.preferredTools = l.preferredTools.filter(str).slice(0, 1);
    if (str(l.seclists)) next.inputs.seclists = l.seclists;
  }
  const s = read<SessionData>(session, SESSION_KEY);
  if (s) {
    for (const f of SESSION_FIELDS) if (str(s.inputs?.[f])) next.inputs[f] = s.inputs[f]!;
    if (s.auth && (AUTH_MODES as readonly string[]).includes(s.auth)) next.auth = s.auth;
    if (s.userMode === 'single' || s.userMode === 'list') next.userMode = s.userMode;
  }
  return next;
}
