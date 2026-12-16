import { useState } from 'react';
import { content } from '../../content';
import { useAppState, useDispatch } from '../../hooks/useAppState';
import { useCopy } from '../../hooks/useCopy';
import { serviceText } from '../../lib/export';
import type { HiddenReason } from '../../lib/filter';
import type { RService } from '../../lib/output';
import type { AuthMode } from '../../schema';
import { BevelButton, LinkButton } from '../ui/Bevel';
import { Html } from '../ui/Html';
import { TextInput } from '../ui/Input';
import { CodeBlock } from './CodeBlock';
import { Collapsible } from './Collapsible';
import { Step } from './Step';
import { Table } from './Table';

function hiddenLabel(reason: HiddenReason, n: number, auth: AuthMode): string {
  const steps = n === 1 ? 'step' : 'steps';
  if (reason === 'what') return `${n} ${steps} hidden by filter`;
  if (reason === 'oscp') return `${n} ${steps} hidden by OSCP-safe`;
  return auth === 'anon' ? `${n} ${steps} need credentials` : `${n} ${steps} for anonymous access only`;
}

export function ServiceSection({ r, multi }: { r: RService; multi: boolean }) {
  const state = useAppState();
  const dispatch = useDispatch();
  const { copy, copied } = useCopy();
  const [revealed, setRevealed] = useState<Set<HiddenReason>>(new Set());
  const s = r.service;
  const ex = state.show.explanations;

  const counts = new Map<HiddenReason, number>();
  for (const st of r.steps) if (st.hidden) counts.set(st.hidden, (counts.get(st.hidden) ?? 0) + 1);
  const toggleReveal = (reason: HiddenReason) =>
    setRevealed((old) => {
      const n = new Set(old);
      if (n.has(reason)) n.delete(reason);
      else n.add(reason);
      return n;
    });

  const cfg = s.config_review;
  const cfgOpen = state.what.includes('config');

  return (
    <section className="svc" id={s.id} aria-labelledby={`${s.id}-h`}>
      <div className="svc-rule" aria-hidden="true" />
      <div className="svc-h">
        <h2 id={`${s.id}-h`}>{s.name}</h2>
        <span className="svc-ports">{s.ports.map((p) => `${p.port}/${p.proto}`).join(' ')}</span>
        <span className="svc-tags">
          {s.tags.map((t) => (
            <span key={t} className={`tag tag-${t}`}>
              [{t}]
            </span>
          ))}
        </span>
        {multi && s.ports.length > 0 && (
          <span className="field svc-port">
            <label htmlFor={`port-${s.id}`}>port</label>
            <TextInput
              id={`port-${s.id}`}
              size={6}
              inputMode="numeric"
              value={r.port}
              invalid={!r.portValid}
              onCommit={(v) => dispatch({ type: 'setPort', service: s.id, value: v === String(s.defaultPort) ? '' : v })}
            />
          </span>
        )}
        <a className="svc-page-link" href={`/services/${s.id}/`} title={`${s.name} cheat sheet: every step on one static page`}>
          [cheat sheet]
        </a>
        <LinkButton className="copy" onClick={() => copy(serviceText(r, { comments: state.show.comments }))} aria-label={`copy all ${s.button} commands`}>
          {copied ? '[copied]' : '[copy service]'}
        </LinkButton>
      </div>

      {ex && (
        <Collapsible title="What it is" open className="about">
          <Html html={s.aboutHtml} />
        </Collapsible>
      )}
      {ex && s.howItWorks && (
        <Collapsible title="How it works" className="how">
          {s.howItWorks.map((p, i) => {
            if ('html' in p) return <Html key={i} html={p.html} />;
            const e = content.explainers[p.explainer];
            if (!e) return null;
            const owner = r.explainers[p.explainer];
            if (owner === 'show') {
              return (
                <div key={i} className="explainer" id={`explainer-${p.explainer}`}>
                  <h4>{e.title}</h4>
                  <Html html={e.html} />
                </div>
              );
            }
            const ownerSvc = content.services.find((x) => x.id === owner);
            return (
              <p key={i} className="explainer-link">
                <b>{e.title}:</b> see{' '}
                <a
                  href={`#explainer-${p.explainer}`}
                  onClick={(ev) => {
                    ev.preventDefault();
                    const el = document.getElementById(`explainer-${p.explainer}`);
                    el?.closest('details')?.setAttribute('open', '');
                    el?.scrollIntoView({ block: 'start' });
                  }}
                >
                  How it works in {ownerSvc?.name ?? owner}
                </a>
                .
              </p>
            );
          })}
        </Collapsible>
      )}

      <div className="steps">
        {r.steps.map((st) =>
          !st.hidden ? (
            <Step key={st.key} rs={st} serviceId={s.id} />
          ) : revealed.has(st.hidden) ? (
            <Step key={st.key} rs={st} serviceId={s.id} revealed={hiddenLabel(st.hidden, 1, r.auth).replace(/^1 step /, 'This step is ')} />
          ) : null,
        )}
        {[...counts].map(([reason, n]) => (
          <p key={reason} className="hidden-line">
            {hiddenLabel(reason, n, r.auth)} —{' '}
            <LinkButton onClick={() => toggleReveal(reason)} aria-expanded={revealed.has(reason)}>
              {revealed.has(reason) ? '[hide]' : '[show]'}
            </LinkButton>
          </p>
        ))}
      </div>

      {s.reference && (
        <Collapsible title={`Reference: ${s.reference.map((t) => t.title).join(' · ')}`}>
          {s.reference.map((t, i) => (
            <Table key={i} t={t} />
          ))}
        </Collapsible>
      )}

      {s.troubleshooting && (
        <Collapsible title="Troubleshooting">
          <Table
            t={{
              columns: ['Symptom', 'Cause', 'Fix'],
              rows: s.troubleshooting.map((x) => [x.symptom, x.cause, x.fix]),
            }}
          />
        </Collapsible>
      )}

      {cfg && (
        <Collapsible title={`On a compromised host: ${cfg.file}`} open={cfgOpen} key={cfgOpen ? 'open' : 'closed'}>
          <p>
            <span className="machine machine-target">TARGET</span>
          </p>
          {ex && cfg.introHtml && <Html html={cfg.introHtml} />}
          <CodeBlock cmd={{ segments: [{ t: 'text', v: cfg.read }], text: cfg.read, interactive: false }} tool="bash" comments={state.show.comments} />
          <Table
            t={{
              title: 'Dangerous settings',
              columns: ['Setting', 'Why it matters'],
              rows: cfg.rows.map((x) => [`<code>${escapeHtml(x.setting)}</code>`, x.why]),
            }}
          />
        </Collapsible>
      )}

      {s.report && (
        <Collapsible title="Report it">
          <p>
            <b>Findings</b>
          </p>
          <ul>
            {s.report.findings.map((f, i) => (
              <li key={i}>
                <Html inline html={f} />
              </li>
            ))}
          </ul>
          <p>
            <b>Remediation</b>
          </p>
          <Html html={s.report.remediationHtml} />
        </Collapsible>
      )}

      {(s.see_also.length > 0 || s.sources.length > 0) && (
        <div className="see-also">
          {s.see_also.length > 0 && (
            <p>
              <b>See also:</b>{' '}
              {s.see_also.map((id) => {
                const o = content.services.find((x) => x.id === id);
                if (!o) return null;
                const on = state.selected.includes(id);
                return (
                  <BevelButton key={id} className="add-svc" disabled={on} onClick={() => dispatch({ type: 'addService', id })}>
                    {on ? `${o.button} ✓` : `+ ${o.button}`}
                  </BevelButton>
                );
              })}
            </p>
          )}
          {s.sources.length > 0 && (
            <p className="sources">
              <b>Sources:</b>{' '}
              {s.sources.map((src, i) => (
                <span key={src.url}>
                  {i > 0 && ' · '}
                  <a href={src.url} rel="noopener">
                    {src.title}
                  </a>
                </span>
              ))}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
