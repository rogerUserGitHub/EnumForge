// One static cheat-sheet page per service (/services/<id>/) and an index (/services/).
// Same content and the same template engine as the tool, rendered with empty
// inputs, so commands show <placeholders>. Plain HTML: no scripts run.

import { CATEGORY_LABEL } from '../src/components/controls/labels';
import { buildOutput, type RCommand, type RStep } from '../src/lib/output';
import { initialState } from '../src/lib/state';
import type { AuthMode, Content, GenService, GenTable } from '../src/schema';
import { esc, shell } from './page-shell';
import { abs, breadcrumbs, SITE_NAME } from './seo';

export const servicePath = (id: string) => `/services/${id}/`;
/** The tool with this service selected. */
export const toolLink = (id: string) => `/#s=${id}`;

const AUTH_LABEL: Record<AuthMode, string> = { anon: 'no credentials', creds: 'user + password', hash: 'NT hash' };
const WARN_LABEL: Record<string, string> = { oscp: '!! OSCP', lockout: '!! lockout', destructive: '!! destructive', noisy: '!! noisy', info: '-- note' };

export function portsText(s: GenService): string {
  if (!s.ports.length) return 'after a shell';
  const tcp = s.ports.filter((p) => p.proto === 'tcp').map((p) => p.port);
  const udp = s.ports.filter((p) => p.proto === 'udp').map((p) => p.port);
  return [tcp.length ? `${tcp.length > 1 ? 'ports' : 'port'} ${[...new Set(tcp)].join(', ')}/tcp` : '', udp.length ? `${[...new Set(udp)].join(', ')}/udp` : '']
    .filter(Boolean)
    .join(' · ');
}

/** Every step rendered under the first auth mode that shows it. */
function renderedSteps(c: Content, s: GenService): { rs: RStep; auth: AuthMode }[] {
  const found = new Map<string, { rs: RStep; auth: AuthMode }>();
  for (const auth of s.auth_modes) {
    const r = buildOutput(c, { ...initialState(), selected: [s.id], auth }).services[0]!;
    for (const rs of r.steps) if (rs.hidden !== 'auth' && !found.has(rs.step.id)) found.set(rs.step.id, { rs, auth: r.auth });
  }
  return s.steps.map((st) => found.get(st.id)!).filter(Boolean);
}

function table(t: GenTable): string {
  return `<div class="table-wrap">${t.title ? `<div class="table-title">${esc(t.title)}</div>` : ''}<table><thead><tr>${t.columns
    .map((c) => `<th>${esc(c)}</th>`)
    .join('')}</tr></thead><tbody>${t.rows.map((r) => `<tr>${r.map((cell) => `<td>${cell}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

function codeBlock(cmd: RCommand, tool: string, oscp?: string): string {
  const lines: string[] = [''];
  for (const seg of cmd.segments) {
    seg.v.split('\n').forEach((part, i) => {
      if (i > 0) lines.push('');
      const h = seg.t === 'ph' ? `<span class="ph">${esc(part)}</span>` : seg.t === 'val' ? `<span class="val">${esc(part)}</span>` : esc(part);
      if (part) lines[lines.length - 1] += h;
    });
  }
  const prompt = cmd.prompt ? `<span class="prompt" aria-hidden="true">${esc(cmd.prompt)} </span>` : '';
  const note = cmd.note ? `<span class="cmt"># ${esc(cmd.note)}</span>\n` : '';
  return `<div class="code${cmd.interactive ? ' interactive' : ''}"><div class="code-head"><span class="code-tool">${esc(tool)}</span>${
    cmd.interactive ? `<span class="code-int">interactive${cmd.prompt ? ` · ${esc(cmd.prompt)}` : ''}</span>` : ''
  }${oscp ? `<span class="code-oscp">OSCP: ${esc(oscp)}</span>` : ''}</div><pre><code>${note}${lines.map((l) => prompt + l).join('\n')}</code></pre></div>`;
}

function stepHtml(c: Content, s: GenService, rs: RStep, auth: AuthMode): string {
  const { step } = rs;
  const authNote = step.when ? ` · with ${step.when.map((a) => AUTH_LABEL[a]).join(' or ')}` : auth !== 'anon' ? ` · with ${AUTH_LABEL[auth]}` : '';
  const blocks = rs.tabs
    .map((tab) => {
      const tool = c.tools[tab.tool];
      const src = step.tools.find((b) => b.tool === tab.tool)!;
      const toolOscp = tool?.oscp === 'restricted' ? tool.oscp_note ?? 'restricted tool' : undefined;
      return tab.commands.map((cmd, i) => codeBlock(cmd, tab.tool, src.commands[i]?.oscp ?? toolOscp)).join('');
    })
    .join('');
  const expected =
    step.output || step.readOutputHtml
      ? `<div class="expected-static"><div class="table-title">${step.output ? 'Expected output and how to read it' : 'How to read the output'}</div>${
          step.output ? `<pre class="sample">${esc(step.output)}</pre>` : ''
        }${step.readOutputHtml ? `<ul class="read">${step.readOutputHtml.map((h) => `<li>${h}</li>`).join('')}</ul>` : ''}</div>`
      : '';
  const next = step.next
    ? `<ul class="next">${step.next
        .map((n) => {
          const [sid, stid] = n.step?.split('#') ?? [];
          const href = n.step ? (sid === s.id ? `#${stid}` : `${servicePath(sid!)}#${stid}`) : n.service ? servicePath(n.service) : '';
          return `<li><span aria-hidden="true">→ </span>${href ? `<a href="${href}">${n.html}</a>` : n.html}</li>`;
        })
        .join('')}</ul>`
    : '';
  return `<section class="step" id="${step.id}">
<div class="step-h"><h3><span class="step-num">[${rs.num}]</span> ${esc(step.title)}</h3><span class="step-tags">${step.tags
    .map((t) => `<span class="tag tag-${t}">[${t}]</span>`)
    .join('')}</span><span class="machine machine-${step.machine}">${step.machine.toUpperCase()}</span></div>
<p class="why">${step.whyHtml}<span class="muted">${esc(authNote)}</span></p>
${step.detailsHtml ? `<div class="details">${step.detailsHtml}</div>` : ''}
${blocks}
${expected}
${(step.tables ?? []).map(table).join('')}
${(step.warnings ?? []).map((w) => `<div class="warn warn-${w.type}" role="note"><span class="warn-label">${WARN_LABEL[w.type]}</span> ${w.html}</div>`).join('')}
${next}
</section>`;
}

export function servicePage(root: string, c: Content, s: GenService): string {
  const steps = renderedSteps(c, s);
  const toolIds = [...new Set(s.steps.flatMap((st) => st.tools.map((b) => b.tool)))];
  const name = s.name;
  const how = (s.howItWorks ?? [])
    .map((p) => {
      if ('html' in p) return p.html;
      const e = c.explainers[p.explainer];
      return e ? `<div class="explainer" id="explainer-${p.explainer}"><h3>${esc(e.title)}</h3>${e.html}</div>` : '';
    })
    .join('\n');
  const related = s.see_also.map((id) => c.services.find((x) => x.id === id)).filter((x): x is GenService => !!x);
  const cfg = s.config_review;

  const sections: [string, string, string][] = []; // [id, heading, html]
  sections.push(['what-it-is', `What ${name} is`, s.aboutHtml]);
  if (how) sections.push(['how-it-works', 'How it works', how]);
  sections.push([
    'steps',
    `${name} enumeration step by step`,
    `<p>Every command below is a template: fill in the target and credentials in <a href="${toolLink(s.id)}">the EnumForge tool</a> and they are shell-quoted and ready to paste. Yellow <span class="ph">&lt;placeholders&gt;</span> mark the values to replace.</p>
<ol class="step-index">${steps.map(({ rs }) => `<li><a href="#${rs.step.id}">${esc(rs.step.title)}</a></li>`).join('')}</ol>
${steps.map(({ rs, auth }) => stepHtml(c, s, rs, auth)).join('\n')}`,
  ]);
  sections.push([
    'tools',
    `Tools for ${name} enumeration`,
    `<div class="table-wrap"><table><thead><tr><th>Tool</th><th>What it does</th><th>Install</th></tr></thead><tbody>${toolIds
      .map((id) => c.tools[id])
      .filter((t) => !!t)
      .map((t) => `<tr><td><code>${esc(t!.id)}</code></td><td>${esc(t!.description)}</td><td><code>${esc(t!.install)}</code></td></tr>`)
      .join('')}</tbody></table></div>`,
  ]);
  if (s.reference) sections.push(['reference', 'Reference', s.reference.map(table).join('')]);
  if (s.troubleshooting)
    sections.push(['troubleshooting', 'Troubleshooting', table({ columns: ['Symptom', 'Cause', 'Fix'], rows: s.troubleshooting.map((x) => [x.symptom, x.cause, x.fix]) })]);
  if (cfg)
    sections.push([
      'config-review',
      `On a compromised host: ${cfg.file}`,
      `<p><span class="machine machine-target">TARGET</span></p>${cfg.introHtml ?? ''}<div class="code"><div class="code-head"><span class="code-tool">bash</span></div><pre><code>${esc(
        cfg.read,
      )}</code></pre></div>${table({ title: 'Dangerous settings', columns: ['Setting', 'Why it matters'], rows: cfg.rows.map((x) => [`<code>${esc(x.setting)}</code>`, x.why]) })}`,
    ]);
  if (s.report)
    sections.push([
      'report',
      'Report it',
      `<p><b>Findings</b></p><ul>${s.report.findings.map((f) => `<li>${f}</li>`).join('')}</ul><p><b>Remediation</b></p>${s.report.remediationHtml}`,
    ]);
  if (related.length)
    sections.push([
      'related',
      'Related services',
      `<ul>${related.map((o) => `<li><a href="${servicePath(o.id)}">${esc(o.name)} enumeration</a> (${esc(portsText(o))}): ${esc(o.summary)}</li>`).join('')}</ul>`,
    ]);
  if (s.sources.length)
    sections.push(['sources', 'Sources', `<ul>${s.sources.map((x) => `<li><a href="${esc(x.url)}" rel="noopener">${esc(x.title)}</a></li>`).join('')}</ul>`]);

  const body = `<nav class="crumbs" aria-label="Breadcrumb"><a href="/">${SITE_NAME}</a> › <a href="/services/">Services</a> › <span aria-current="page">${esc(s.button)}</span></nav>
<h1>${esc(name)} enumeration</h1>
<p class="intro"><span class="mono">${esc(portsText(s))}</span> · ${esc(s.summary)}</p>
<p class="cta"><a class="bevel cta-btn" href="${toolLink(s.id)}">Open ${esc(s.button)} in the tool</a> <span class="muted">Fill in your target and credentials; copy the commands.</span></p>
${s.aliases.length ? `<p class="muted aka">Also covers: ${s.aliases.map(esc).join(', ')}.</p>` : ''}
<nav class="toc" aria-label="On this page"><div class="toc-h">On this page</div><ol>${sections.map(([id, h]) => `<li><a href="#${id}">${esc(h)}</a></li>`).join('')}</ol></nav>
${sections.map(([id, h, html]) => `<h2 id="${id}">${esc(h)}</h2>\n${html}`).join('\n')}`;

  const path = servicePath(s.id);
  return shell(root, c, {
    path,
    navCurrent: '/services/',
    title: s.seo.title,
    description: s.seo.description,
    type: 'article',
    bodyClass: 'svc-page',
    ld: [
      {
        '@context': 'https://schema.org',
        '@type': 'TechArticle',
        headline: `${name} enumeration`,
        name: s.seo.title,
        description: s.seo.description,
        url: abs(path),
        mainEntityOfPage: abs(path),
        dateModified: c.builtAt,
        inLanguage: 'en',
        proficiencyLevel: 'Beginner',
        keywords: [`${name} enumeration`, ...s.ports.map((p) => `port ${p.port}`), ...toolIds, 'OSCP', 'CPTS', 'pentest'].join(', '),
        image: abs('/img/enumforge-banner.jpg'),
        author: { '@type': 'Organization', name: 'dirkx.dev', url: 'https://dirkx.dev' },
        publisher: { '@type': 'Organization', name: SITE_NAME, url: abs('/') },
      },
      breadcrumbs([
        [SITE_NAME, '/'],
        ['Services', '/services/'],
        [s.button, path],
      ]),
    ],
    body,
  });
}

export function servicesIndex(root: string, c: Content): string {
  const groups = new Map<string, GenService[]>();
  for (const s of c.services) groups.set(s.category, [...(groups.get(s.category) ?? []), s]);
  const body = `<nav class="crumbs" aria-label="Breadcrumb"><a href="/">${SITE_NAME}</a> › <span aria-current="page">Services</span></nav>
<h1>Service enumeration cheat sheets</h1>
<p class="intro">${c.services.length} services, each with the commands, expected output and how to read it, troubleshooting, config review and report notes. Pick one, or <a href="/">open the tool</a> to fill in your target.</p>
${[...groups]
  .map(
    ([cat, list]) => `<h2 id="${cat}">${esc(CATEGORY_LABEL[cat as keyof typeof CATEGORY_LABEL] ?? cat)}</h2>
<div class="table-wrap"><table class="services"><thead><tr><th>Service</th><th>Ports</th><th>What you get</th></tr></thead><tbody>${list
      .map((s) => `<tr><td><a href="${servicePath(s.id)}">${esc(s.name)} enumeration</a></td><td class="mono">${esc(portsText(s))}</td><td>${esc(s.summary)}</td></tr>`)
      .join('')}</tbody></table></div>`,
  )
  .join('\n')}`;
  return shell(root, c, {
    path: '/services/',
    title: 'Service Enumeration Cheat Sheets: Commands by Port',
    description: `Enumeration cheat sheets for ${c.services.length} services by port: SMB, FTP, SSH, SMTP, DNS, LDAP, SNMP, MySQL, MSSQL, Oracle, RDP, WinRM, NFS, Redis and more.`,
    ld: [
      breadcrumbs([
        [SITE_NAME, '/'],
        ['Services', '/services/'],
      ]),
      {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        itemListElement: c.services.map((s, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(servicePath(s.id)), name: `${s.name} enumeration` })),
      },
    ],
    body,
  });
}
