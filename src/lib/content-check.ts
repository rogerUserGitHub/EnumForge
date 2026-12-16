// Cross-reference checks on parsed (source) content. zod checks the shape of
// each file; this checks what one file says about the others. Pure.

import type { ServiceSrc, ToolSrc } from '../schema';
import { checkTemplate } from './render';

export function checkContent(services: ServiceSrc[], tools: ToolSrc[], explainers: string[]): string[] {
  const errors: string[] = [];
  const ids = new Set(services.map((s) => s.id));
  const toolIds = new Set(tools.map((t) => t.id));
  const explainerIds = new Set(explainers);
  const stepIds = new Set(services.flatMap((s) => s.steps.map((st) => `${s.id}#${st.id}`)));

  const seen = new Set<string>();
  for (const s of services) {
    const where = (rest = '') => `${s.id}${rest}`;
    if (seen.has(s.id)) errors.push(`${s.id}: duplicate service id`);
    seen.add(s.id);

    if (s.ports.filter((p) => p.default).length > 1) errors.push(where(': more than one default port'));

    const stepSeen = new Set<string>();
    for (const step of s.steps) {
      const at = where(`#${step.id}`);
      if (stepSeen.has(step.id)) errors.push(`${at}: duplicate step id`);
      stepSeen.add(step.id);
      for (const mode of step.when ?? []) {
        if (!s.auth_modes.includes(mode)) errors.push(`${at}: when '${mode}' is not in the service's auth_modes`);
      }
      const tabSeen = new Set<string>();
      const prose = [step.why, step.details ?? '', ...(step.read_output ?? []), ...(step.warnings ?? []).map((w) => w.text), ...(step.next ?? []).map((n) => n.text)];
      if (prose.some((t) => t.includes('{{'))) errors.push(`${at}: {{…}} is only allowed in cmd and note, not in Markdown text`);
      for (const block of step.tools) {
        if (!toolIds.has(block.tool)) errors.push(`${at}: tool '${block.tool}' is not in tools.yaml`);
        if (tabSeen.has(block.tool)) errors.push(`${at}: tool '${block.tool}' listed twice`);
        tabSeen.add(block.tool);
        for (const c of block.commands) {
          for (const e of checkTemplate(c.cmd)) errors.push(`${at} [${block.tool}]: ${e}`);
          if (c.note) for (const e of checkTemplate(c.note)) errors.push(`${at} [${block.tool}] note: ${e}`);
          if (c.prompt && !c.interactive) errors.push(`${at} [${block.tool}]: prompt without interactive: true`);
        }
      }
      for (const n of step.next ?? []) {
        if (n.step && !stepIds.has(n.step)) errors.push(`${at}: next step '${n.step}' does not exist`);
        if (n.service && !ids.has(n.service)) errors.push(`${at}: next service '${n.service}' does not exist`);
      }
    }
    for (const other of s.see_also) {
      if (!ids.has(other)) errors.push(where(`: see_also '${other}' does not exist`));
      if (other === s.id) errors.push(where(': see_also lists itself'));
    }
    for (const m of (s.how_it_works ?? '').matchAll(/\{\{explainer:([a-z0-9-]+)\}\}/g)) {
      if (!explainerIds.has(m[1]!)) errors.push(where(`: explainer '${m[1]}' does not exist`));
    }
  }
  return errors;
}
