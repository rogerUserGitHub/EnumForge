import { content } from '../../content';
import { useAppState, useDispatch } from '../../hooks/useAppState';
import { availableTags, effectiveAuth } from '../../lib/filter';
import { TAGS } from '../../schema';
import { Toggle } from '../ui/Bevel';
import { Fieldset } from '../ui/Fieldset';
import { TAG_LABEL } from './labels';

export function WhatFilter() {
  const state = useAppState();
  const dispatch = useDispatch();
  const svc = content.services.find((s) => s.id === state.selected[0]);
  // Without a service every tag is available; with one, only tags it has steps for.
  const available = svc ? availableTags(svc, effectiveAuth(svc, state.auth)) : null;
  return (
    <Fieldset n={2} title="What">
      <div className="row">
        <span role="group" aria-label="What do you want to do" className="what-buttons">
          <Toggle pressed={state.what.length === 0} onClick={() => dispatch({ type: 'toggleWhat', tag: 'all' })}>
            All
          </Toggle>
          {TAGS.map((t) => {
            const pressed = state.what.includes(t);
            const na = !!available && !available.has(t);
            return (
              <Toggle
                key={t}
                pressed={pressed}
                // A pressed tag stays clickable so it can be switched off.
                disabled={na && !pressed}
                className={na ? 'na' : undefined}
                title={na && svc ? `${svc.button} has no "${TAG_LABEL[t]}" steps${svc.auth_modes.length > 1 ? ' with this auth mode' : ''}` : undefined}
                onClick={() => dispatch({ type: 'toggleWhat', tag: t })}
              >
                {TAG_LABEL[t]}
              </Toggle>
            );
          })}
        </span>
        <label className="check oscp-safe" title="Hide Metasploit modules and actively exploiting scripts">
          <input type="checkbox" checked={state.oscpSafe} onChange={(e) => dispatch({ type: 'setOscpSafe', value: e.target.checked })} />{' '}
          OSCP-safe
        </label>
      </div>
    </Fieldset>
  );
}
