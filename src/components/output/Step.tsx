import { useRef, type KeyboardEvent } from 'react';
import { content } from '../../content';
import { useAppState, useDispatch } from '../../hooks/useAppState';
import { useCopy } from '../../hooks/useCopy';
import { stepText } from '../../lib/export';
import type { RStep } from '../../lib/output';
import { LinkButton } from '../ui/Bevel';
import { Html } from '../ui/Html';
import { CodeBlock } from './CodeBlock';
import { Collapsible } from './Collapsible';
import { Table } from './Table';
import { Warning } from './Warning';

export function stepAnchor(serviceId: string, stepId: string) {
  return `${serviceId}-${stepId}`;
}

function ToolTabs({ rs }: { rs: RStep }) {
  const dispatch = useDispatch();
  const open = rs.tabs.filter((t) => !t.hidden);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  if (open.length < 2) return null;
  const onKey = (e: KeyboardEvent, i: number) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const n = (i + d + open.length) % open.length;
    dispatch({ type: 'setTab', key: rs.key, tool: open[n]!.tool });
    refs.current[n]?.focus();
  };
  return (
    <div className="tabs" role="tablist" aria-label={`Tools for ${rs.step.title}`}>
      {open.map((t, i) => {
        const sel = t.tool === rs.active;
        return (
          <button
            key={t.tool}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`tab-${rs.key}-${t.tool}`}
            aria-selected={sel}
            aria-controls={`panel-${rs.key}`}
            tabIndex={sel ? 0 : -1}
            className={`bevel tab${sel ? ' tab-on' : ''}`}
            title={content.tools[t.tool]?.description}
            onClick={() => dispatch({ type: 'setTab', key: rs.key, tool: t.tool })}
            onKeyDown={(e) => onKey(e, i)}
          >
            {t.tool}
          </button>
        );
      })}
    </div>
  );
}

export function Step({ rs, serviceId, revealed }: { rs: RStep; serviceId: string; revealed?: string }) {
  const { show } = useAppState();
  const dispatch = useDispatch();
  const { copy, copied } = useCopy();
  const { step } = rs;
  const tab = rs.tabs.find((t) => t.tool === rs.active)!;
  const hiddenTabs = rs.tabs.filter((t) => t.hidden);
  const hiddenCmds = tab.hidden ? [] : tab.commands.filter((c) => c.hidden);
  const anchor = stepAnchor(serviceId, step.id);

  return (
    <section className={`step${revealed ? ' step-revealed' : ''}`} id={anchor} aria-labelledby={`${anchor}-h`}>
      <div className="step-h">
        <h4 id={`${anchor}-h`}>
          <span className="step-num">[{rs.num}]</span> {step.title}
        </h4>
        <span className="step-tags">
          {step.tags.map((t) => (
            <span key={t} className={`tag tag-${t}`}>
              [{t}]
            </span>
          ))}
        </span>
        <span className={`machine machine-${step.machine}`}>{step.machine.toUpperCase()}</span>
        <LinkButton className="copy" onClick={() => copy(stepText(rs, { comments: show.comments }))} aria-label={`copy step ${rs.num}`}>
          {copied ? '[copied]' : '[copy]'}
        </LinkButton>
      </div>
      {revealed && <p className="revealed-note">{revealed}</p>}
      <p className="why">
        <Html inline html={step.whyHtml} />
      </p>
      {show.explanations && step.detailsHtml && <Html className="details" html={step.detailsHtml} />}

      <ToolTabs rs={rs} />
      <div role={rs.tabs.filter((t) => !t.hidden).length > 1 ? 'tabpanel' : undefined} id={`panel-${rs.key}`} aria-labelledby={`tab-${rs.key}-${rs.active}`}>
        {tab.hidden ? (
          <p className="oscp-hidden">hidden by OSCP-safe: {tab.hidden}</p>
        ) : (
          tab.commands.filter((c) => !c.hidden).map((c, i) => <CodeBlock key={i} cmd={c} tool={tab.tool} comments={show.comments} />)
        )}
      </div>
      {(hiddenTabs.length > 0 || hiddenCmds.length > 0) && !tab.hidden && (
        <ul className="oscp-hidden">
          {hiddenTabs.map((t) => (
            <li key={t.tool}>
              hidden by OSCP-safe: <code>{t.tool}</code>, {t.hidden}
            </li>
          ))}
          {hiddenCmds.map((c, i) => (
            <li key={i}>hidden by OSCP-safe: a {tab.tool} command, {c.hidden}</li>
          ))}
        </ul>
      )}

      {show.expected && (step.output || step.readOutputHtml) && (
        <Collapsible title={step.output ? 'expected output + how to read it' : 'how to read the output'} className="expected">
          {step.output && <pre className="sample">{step.output}</pre>}
          {step.readOutputHtml && (
            <ul className="read">
              {step.readOutputHtml.map((h, i) => (
                <li key={i}>
                  <Html inline html={h} />
                </li>
              ))}
            </ul>
          )}
        </Collapsible>
      )}

      {step.tables?.map((t, i) => <Table key={i} t={t} />)}
      {step.warnings?.map((w, i) => <Warning key={i} type={w.type} html={w.html} />)}

      {step.next && (
        <ul className="next">
          {step.next.map((n, i) => {
            const [sid, stid] = n.step?.split('#') ?? [];
            return (
              <li key={i}>
                <span aria-hidden="true">→ </span>
                {n.step ? (
                  <a href={`#${stepAnchor(sid!, stid!)}`} onClick={(e) => {
                    e.preventDefault();
                    document.getElementById(stepAnchor(sid!, stid!))?.scrollIntoView({ block: 'start' });
                  }}>
                    <Html inline html={n.html} />
                  </a>
                ) : (
                  <Html inline html={n.html} />
                )}
                {n.service && (
                  <>
                    {' '}
                    <button type="button" className="bevel add-svc" onClick={() => dispatch({ type: 'addService', id: n.service! })}>
                      + add {content.services.find((s) => s.id === n.service)?.button}
                    </button>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
