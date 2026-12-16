import { content } from '../../content';
import { useAppState, useDispatch } from '../../hooks/useAppState';
import { useRenderedOutput } from '../../hooks/useRenderedOutput';
import { recommendTool, selectedInPortOrder, toolsInUse, visibleTools } from '../../lib/filter';
import { targetKind } from '../../lib/validate';
import type { ShowToggles } from '../../lib/state';
import { BevelButton, Toggle } from '../ui/Bevel';
import { Fieldset } from '../ui/Fieldset';

const TOGGLES: [keyof ShowToggles, string][] = [
  ['explanations', 'explanations'],
  ['comments', 'comments in code'],
  ['expected', 'expected output'],
];

export function ToolsRow() {
  const state = useAppState();
  const dispatch = useDispatch();
  const tools = toolsInUse(selectedInPortOrder(content.services, state.selected));
  const model = useRenderedOutput();
  const shown = visibleTools(model);
  const rec = recommendTool(model, targetKind(state.inputs.target) === 'cidr');

  return (
    <Fieldset n={4} title="Tools & output">
      <div className="row tools-row" role="group" aria-label="Preferred tools">
        <span className="lbl" style={{ marginRight: 6 }}>Tools:</span>
        {tools.length === 0 && <span className="muted">pick a service to see its tools</span>}
        {tools.map((id) => {
          const t = content.tools[id]!;
          const on = state.preferredTools.includes(id);
          const na = !shown.has(id);
          const isRec = rec?.tool === id;
          return (
            <Toggle
              key={id}
              pressed={on}
              disabled={na && !on}
              className={[na ? 'na' : '', isRec ? 'rec' : ''].filter(Boolean).join(' ') || undefined}
              title={`${t.description}\nInstall: ${t.install}${na ? '\n(no visible steps use it with the current filters)' : ''}${
                isRec ? `\nRecommended: covers ${rec.covered} of ${rec.total} visible steps` : ''
              }`}
              onClick={() => dispatch(on ? { type: 'unpreferTool', tool: id } : { type: 'preferTool', tool: id })}
            >
              {id}
              {isRec && (
                <span className="rec-mark" aria-hidden="true">
                  *
                </span>
              )}
            </Toggle>
          );
        })}
        {rec && (
          <span className="muted rec-note">
            * recommended here: <b>{rec.tool}</b> covers {rec.covered} of {rec.total} visible step{rec.total === 1 ? '' : 's'}
            {rec.range ? ' on a range' : ''}
            {state.preferredTools[0] && state.preferredTools[0] !== rec.tool ? ` (you prefer ${state.preferredTools[0]})` : ''}
          </span>
        )}
      </div>
      <div className="row">
        {TOGGLES.map(([k, label]) => (
          <label key={k} className="check">
            <input type="checkbox" checked={state.show[k]} onChange={(e) => dispatch({ type: 'setShow', key: k, value: e.target.checked })} />{' '}
            {label}
          </label>
        ))}
        <BevelButton className="clear-all" onClick={() => dispatch({ type: 'clearAll' })} title="Clear target, user, password, hash and paths">
          clear all
        </BevelButton>
      </div>
    </Fieldset>
  );
}
