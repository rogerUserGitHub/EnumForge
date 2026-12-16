import { useAppState } from '../../hooks/useAppState';
import { useCopy } from '../../hooks/useCopy';
import { useRenderedOutput } from '../../hooks/useRenderedOutput';
import { allText } from '../../lib/export';
import { LinkButton } from '../ui/Bevel';
import { EmptyState } from './EmptyState';
import { ServiceSection } from './ServiceSection';
import { stepAnchor } from './Step';

function jump(id: string) {
  const el = document.getElementById(id);
  el?.scrollIntoView({ block: 'start' });
  el?.focus?.();
}

export function OutputArea() {
  const state = useAppState();
  const model = useRenderedOutput();
  const { copy, copied } = useCopy();
  const n = model.services.length;

  return (
    <div className="output" id="output" tabIndex={-1} aria-label="Output">
      <div className="out-head">
        <span className="out-title">OUTPUT</span>
        <span className="out-summary" aria-live="polite">
          {n} {n === 1 ? 'service' : 'services'} · {model.visibleSteps} {model.visibleSteps === 1 ? 'step' : 'steps'}
        </span>
        <LinkButton className="copy" disabled={!n} onClick={() => copy(allText(model, { comments: state.show.comments }))}>
          {copied ? '[copied]' : '[copy all]'}
        </LinkButton>
      </div>
      {n > 0 && (
        <p className="jump">
          Jump to:{' '}
          {model.services.map((r, i) => (
            <span key={r.service.id}>
              {i > 0 && ' · '}
              <a href={`#${r.service.id}`} onClick={(e) => { e.preventDefault(); jump(r.service.id); }}>
                {r.service.button}
              </a>{' '}
              (
              {r.steps
                .filter((s) => !s.hidden)
                .map((s, j) => (
                  <span key={s.key}>
                    {j > 0 && ' '}
                    <a href={`#${stepAnchor(r.service.id, s.step.id)}`} onClick={(e) => { e.preventDefault(); jump(stepAnchor(r.service.id, s.step.id)); }}>
                      {s.num}
                    </a>
                  </span>
                ))}
              )
            </span>
          ))}
        </p>
      )}
      <div className="out-rule" aria-hidden="true" />
      {n === 0 ? <EmptyState /> : model.services.map((r) => <ServiceSection key={r.service.id} r={r} multi={n > 1} />)}
    </div>
  );
}
