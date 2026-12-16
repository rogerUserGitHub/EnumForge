// Which service buttons are shown, which steps and tools are visible. Pure.

import type { AuthMode, Category, GenService, GenStep, GenTool, Tag } from '../schema';

export function matchesSearch(s: GenService, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  if (/^\d+$/.test(q)) return s.ports.some((p) => String(p.port).startsWith(q));
  const hay = [s.id, s.name, s.button, ...s.aliases].map((x) => x.toLowerCase());
  return hay.some((h) => h.includes(q));
}

/** Service buttons to show for a search + category. Never changes the selection. */
export function visibleServices(services: GenService[], search: string, category: Category | 'all'): GenService[] {
  return services.filter((s) => (category === 'all' || s.category === category) && matchesSearch(s, search));
}

/** "445" + Enter selects SMB: exact port match, default ports first. */
export function serviceForPort(services: GenService[], query: string): string | undefined {
  const q = query.trim();
  if (!/^\d{1,5}$/.test(q)) return undefined;
  const n = Number(q);
  return (services.find((s) => s.defaultPort === n) ?? services.find((s) => s.ports.some((p) => p.port === n)))?.id;
}

/** Search + Enter: a port, or the single remaining match, or an exact name/alias. */
export function serviceForQuery(services: GenService[], query: string): string | undefined {
  const byPort = serviceForPort(services, query);
  if (byPort) return byPort;
  const q = query.trim().toLowerCase();
  if (!q) return undefined;
  const exact = services.find((s) => [s.id, s.button.toLowerCase(), ...s.aliases].includes(q));
  if (exact) return exact.id;
  const hits = services.filter((s) => matchesSearch(s, q));
  return hits.length === 1 ? hits[0]!.id : undefined;
}

/** Selected services in port order. Unknown ids are ignored. */
export function selectedInPortOrder(services: GenService[], selected: string[]): GenService[] {
  return services
    .filter((s) => selected.includes(s.id))
    .sort((a, b) => a.defaultPort - b.defaultPort || a.id.localeCompare(b.id));
}

/** The auth mode a service runs in: hash falls back to creds where hash isn't supported. */
export function effectiveAuth(s: GenService, auth: AuthMode): AuthMode {
  if (s.auth_modes.includes(auth)) return auth;
  if (auth === 'hash' && s.auth_modes.includes('creds')) return 'creds';
  return s.auth_modes[0]!;
}

export type HiddenReason = 'auth' | 'what' | 'oscp';

export interface ToolView {
  tool: string;
  /** Set when OSCP-safe hides the whole tool; the reason is shown to the user. */
  hidden?: string;
  commands: { index: number; hidden?: string }[];
}

/** Tool tabs of a step with OSCP-safe applied. */
export function toolViews(step: GenStep, oscpSafe: boolean, tools: Record<string, GenTool>): ToolView[] {
  return step.tools.map((b) => {
    const reg = tools[b.tool];
    const toolHidden = oscpSafe && reg && reg.oscp !== 'ok' ? (reg.oscp_note ?? `${reg.name} is not OSCP-safe`) : undefined;
    const commands = b.commands.map((c, index) => (oscpSafe && c.oscp ? { index, hidden: c.oscp } : { index }));
    const allHidden = commands.every((c) => c.hidden);
    const hidden = toolHidden ?? (allHidden ? commands[0]!.hidden : undefined);
    return hidden ? { tool: b.tool, hidden, commands } : { tool: b.tool, commands };
  });
}

export interface StepFilter {
  what: Tag[];
  auth: AuthMode;
  oscpSafe: boolean;
}

/** Why a step is collapsed, or null when it is shown. Auth first, then What, then OSCP-safe. */
export function hiddenReason(step: GenStep, f: StepFilter, tools: Record<string, GenTool>): HiddenReason | null {
  if (step.when && !step.when.includes(f.auth)) return 'auth';
  if (f.what.length && !step.tags.some((t) => f.what.includes(t))) return 'what';
  if (f.oscpSafe && toolViews(step, true, tools).every((t) => t.hidden)) return 'oscp';
  return null;
}

/** "What" tags with at least one step for this service under this auth mode. */
export function availableTags(s: GenService, auth: AuthMode): Set<Tag> {
  const out = new Set<Tag>();
  for (const st of s.steps) if (!st.when || st.when.includes(auth)) for (const t of st.tags) out.add(t);
  if (s.config_review) out.add('config');
  return out;
}

/** Tools with at least one visible command in the current output (not filtered by What, auth or OSCP-safe). */
export function visibleTools(model: { services: { steps: { hidden: unknown; tabs: { tool: string; hidden?: unknown }[] }[] }[] }): Set<string> {
  const out = new Set<string>();
  for (const r of model.services) for (const st of r.steps) if (!st.hidden) for (const t of st.tabs) if (!t.hidden) out.add(t.tool);
  return out;
}

export interface ToolRecommendation {
  tool: string;
  /** Visible steps this tool has a usable command for. */
  covered: number;
  /** Visible steps in total. */
  total: number;
  /** The target is a range, and only range-capable commands counted. */
  range: boolean;
}

/**
 * The tool that covers the most visible steps for the current service, What
 * filter, auth mode and OSCP-safe setting. With a CIDR target only commands
 * marked `cidr` count, because the others can't take a range. Ties go to the
 * tool that appears first. Null when no visible step has a usable command.
 */
export function recommendTool(
  model: { services: { steps: { hidden: unknown; step: GenStep; tabs: { tool: string; hidden?: unknown; commands: { hidden?: unknown }[] }[] }[] }[] },
  range: boolean,
): ToolRecommendation | null {
  const score = new Map<string, number>();
  let total = 0;
  for (const r of model.services) {
    for (const st of r.steps) {
      if (st.hidden) continue;
      total++;
      for (const tab of st.tabs) {
        if (tab.hidden) continue;
        const src = st.step.tools.find((b) => b.tool === tab.tool);
        const usable = tab.commands.some((c, i) => !c.hidden && (!range || !!src?.commands[i]?.cidr));
        if (usable) score.set(tab.tool, (score.get(tab.tool) ?? 0) + 1);
      }
    }
  }
  let best: ToolRecommendation | null = null;
  for (const [tool, covered] of score) if (!best || covered > best.covered) best = { tool, covered, total, range };
  return best;
}

/** Tools used by the selected services, in first-use order (for the Tools row). */
export function toolsInUse(services: GenService[]): string[] {
  const seen = new Set<string>();
  for (const s of services) for (const st of s.steps) for (const b of st.tools) seen.add(b.tool);
  return [...seen];
}

/** For each explainer: the first selected service embedding it shows it; later ones link to it. */
export function explainerOwners(services: GenService[]): Map<string, string> {
  const owners = new Map<string, string>();
  for (const s of services) {
    for (const part of s.howItWorks ?? []) {
      if ('explainer' in part && !owners.has(part.explainer)) owners.set(part.explainer, s.id);
    }
  }
  return owners;
}
