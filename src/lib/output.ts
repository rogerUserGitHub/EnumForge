// Builds the output model: for each selected service, its steps with filters
// applied and every command rendered with the user's values. Pure; the React
// layer only memoises this and draws it.

import type { AuthMode, Content, GenCommand, GenService, GenStep } from '../schema';
import { effectiveAuth, explainerOwners, hiddenReason, selectedInPortOrder, toolViews, type HiddenReason } from './filter';
import { render, renderText, type RenderContext, type Segment } from './render';
import type { AppState } from './state';
import { isNtHash, isPort, targetKind } from './validate';

export interface RCommand {
  segments: Segment[];
  /** Plain text, ready to copy. */
  text: string;
  /** Rendered note (one line), if any. */
  note?: string;
  interactive: boolean;
  prompt?: string;
  /** OSCP-safe reason when this command is hidden. */
  hidden?: string;
}

export interface RTab {
  tool: string;
  commands: RCommand[];
  hidden?: string;
}

export interface RStep {
  step: GenStep;
  /** 1-based position in the service, stable across filters. */
  num: number;
  /** "service.step" */
  key: string;
  hidden: HiddenReason | null;
  tabs: RTab[];
  /** The tab shown: explicit choice → Tools-row preference → first visible. */
  active: string;
}

export interface RService {
  service: GenService;
  port: string;
  portValid: boolean;
  auth: AuthMode;
  steps: RStep[];
  /** explainer id → 'show' here, or the id of the service that shows it. */
  explainers: Record<string, 'show' | string>;
}

export interface OutputModel {
  services: RService[];
  visibleSteps: number;
}

const TLS_WEB_PORTS = new Set([443, 4443, 8443, 9443]);

export function servicePort(state: AppState, s: GenService): string {
  const o = state.ports[s.id];
  return o !== undefined && o !== '' ? o : String(s.defaultPort);
}

export function buildContext(state: AppState, s: GenService, cmd: Pick<GenCommand, 'cidr' | 'interactive'>): RenderContext {
  const i = state.inputs;
  const auth = effectiveAuth(s, state.auth);
  const v = (x: string) => (x.trim() === '' ? undefined : x.trim());
  const kind = targetKind(i.target);
  // An invalid target renders as <target>, so the target is always shell-safe.
  const target = kind === null || (kind === 'cidr' && !cmd.cidr) ? undefined : i.target.trim();
  const portRaw = servicePort(state, s);
  const port = isPort(portRaw) ? String(Number(portRaw)) : undefined;
  const pass = state.passMode === 'empty' ? '' : state.passMode === 'single' ? (i.pass === '' ? undefined : i.pass) : undefined;
  const p = state.prefs;
  return {
    vars: {
      target,
      port,
      domain: v(i.domain),
      // In list mode the single-value fields render as placeholders: a command
      // that needs one user or one password should say so, not reuse stale input.
      user: state.userMode === 'single' ? v(i.user) : undefined,
      userlist: v(i.userlist),
      pass,
      passlist: v(i.passlist),
      hash: isNtHash(i.hash) ? i.hash.trim().toLowerCase() : undefined,
      lhost: v(i.lhost),
      seclists: v(i.seclists) ?? '/usr/share/seclists',
      outdir: v(i.outdir),
      // Web URLs: TLS ports get https://, everything else http://.
      scheme: port !== undefined && TLS_WEB_PORTS.has(Number(port)) ? 'https' : 'http',
      'tool.nxc': p.nxc,
      'tool.impacket': p.impacket,
      'tool.xfreerdp': p.freerdp,
      'tool.mongo': p.mongo,
      'tool.odat': p.odat,
    },
    flags: {
      anon: auth === 'anon',
      creds: auth === 'creds',
      hash: auth === 'hash',
      userlist: state.userMode === 'list',
      passlist: state.passMode === 'list',
      nopass: state.passMode === 'empty',
      defaultport: port === undefined || Number(port) === s.defaultPort,
    },
    interactive: !!cmd.interactive,
  };
}

function renderCommand(state: AppState, s: GenService, c: GenCommand, hidden?: string): RCommand {
  const ctx = buildContext(state, s, c);
  const segments = render(c.cmd, ctx);
  const out: RCommand = { segments, text: segments.map((x) => x.v).join(''), interactive: !!c.interactive };
  if (c.note) out.note = renderText(c.note, { ...ctx, interactive: true });
  if (c.prompt) out.prompt = c.prompt;
  if (hidden) out.hidden = hidden;
  return out;
}

export function buildOutput(content: Content, state: AppState): OutputModel {
  const services = selectedInPortOrder(content.services, state.selected);
  const owners = explainerOwners(services);
  let visibleSteps = 0;
  const out = services.map((s): RService => {
    const auth = effectiveAuth(s, state.auth);
    const steps = s.steps.map((step, idx): RStep => {
      const key = `${s.id}.${step.id}`;
      const views = toolViews(step, state.oscpSafe, content.tools);
      const tabs = views.map((tv): RTab => {
        const block = step.tools.find((b) => b.tool === tv.tool)!;
        const commands = tv.commands.map((c) => renderCommand(state, s, block.commands[c.index]!, c.hidden));
        return tv.hidden ? { tool: tv.tool, commands, hidden: tv.hidden } : { tool: tv.tool, commands };
      });
      const open = tabs.filter((t) => !t.hidden).map((t) => t.tool);
      const explicit = state.tabs[key];
      const active =
        (explicit && open.includes(explicit) ? explicit : undefined) ??
        state.preferredTools.find((t) => open.includes(t)) ??
        open[0] ??
        tabs[0]!.tool;
      const hidden = hiddenReason(step, { what: state.what, auth, oscpSafe: state.oscpSafe }, content.tools);
      if (!hidden) visibleSteps++;
      return { step, num: idx + 1, key, hidden, tabs, active };
    });
    const explainers: Record<string, string> = {};
    for (const part of s.howItWorks ?? []) {
      if ('explainer' in part) {
        const owner = owners.get(part.explainer)!;
        explainers[part.explainer] = owner === s.id ? 'show' : owner;
      }
    }
    const port = servicePort(state, s);
    return { service: s, port, portValid: isPort(port), auth, steps, explainers };
  });
  return { services: out, visibleSteps };
}
