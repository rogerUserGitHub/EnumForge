// Text for the copy buttons. Pure.
//
// - one command: exactly the command (interactive lines as typed)
// - one step / service / all: the visible commands of the active tab, with
//   "# ── SMB · [2] List the shares ──" headers; interactive lines come out
//   as comments so pasting into a shell never runs them locally.

import type { OutputModel, RCommand, RService, RStep } from './output';

export interface ExportOptions {
  comments: boolean;
}

/** Drop "# …" lines when comments are off. */
export function stripComments(text: string): string {
  return text
    .split('\n')
    .filter((l) => !/^\s*#/.test(l))
    .join('\n');
}

export function commandText(c: RCommand, o: ExportOptions): string {
  return o.comments ? c.text : stripComments(c.text);
}

function blockText(c: RCommand, o: ExportOptions): string {
  const lines: string[] = [];
  if (o.comments && c.note) lines.push(`# ${c.note}`);
  if (c.interactive) {
    if (o.comments) lines.push(`# interactive${c.prompt ? ` (${c.prompt})` : ''}: type these inside the session`);
    lines.push(...c.text.split('\n').map((l) => `#   ${l}`));
  } else {
    const t = commandText(c, o);
    if (t.trim()) lines.push(t);
  }
  return lines.join('\n');
}

/** Commands of the step's active tab (OSCP-hidden ones left out). */
export function stepText(rs: RStep, o: ExportOptions): string {
  const tab = rs.tabs.find((t) => t.tool === rs.active);
  if (!tab || tab.hidden) return '';
  return tab.commands
    .filter((c) => !c.hidden)
    .map((c) => blockText(c, o))
    .filter(Boolean)
    .join('\n');
}

export function stepHeader(r: RService, rs: RStep): string {
  return `# ── ${r.service.button} · [${rs.num}] ${rs.step.title} ──`;
}

export function serviceText(r: RService, o: ExportOptions): string {
  return r.steps
    .filter((s) => !s.hidden)
    .map((s) => `${stepHeader(r, s)}\n${stepText(s, o)}`)
    .join('\n\n');
}

export function allText(m: OutputModel, o: ExportOptions): string {
  return m.services
    .map((r) => serviceText(r, o))
    .filter(Boolean)
    .join('\n\n');
}
