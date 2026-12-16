import { content } from '../../content';
import { useAppState, useDispatch } from '../../hooks/useAppState';
import { selectedInPortOrder, serviceForQuery, visibleServices } from '../../lib/filter';
import { CATEGORIES } from '../../schema';
import { LinkButton, Toggle } from '../ui/Bevel';
import { Fieldset } from '../ui/Fieldset';
import { CATEGORY_LABEL } from './labels';

const presentCategories = CATEGORIES.filter((c) => content.services.some((s) => s.category === c));

export function ServicePicker() {
  const state = useAppState();
  const dispatch = useDispatch();
  const shown = visibleServices(content.services, state.search, state.category);
  const selected = selectedInPortOrder(content.services, state.selected);

  return (
    <Fieldset n={1} title="Service">
      <div className="row row-search">
        <label htmlFor="search">Search</label>
        <span className="search-wrap">
          <input
            id="search"
            className="sunken search"
            type="search"
            placeholder="445, smb, samba, imap …"
            autoComplete="off"
            spellCheck={false}
            value={state.search}
            onChange={(e) => dispatch({ type: 'setSearch', value: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                const id = serviceForQuery(content.services, state.search);
                if (id) {
                  dispatch({ type: 'addService', id });
                  dispatch({ type: 'setSearch', value: '' });
                }
              } else if (e.key === 'Escape') {
                dispatch({ type: 'setSearch', value: '' });
              }
            }}
          />
          <span className="cursor" aria-hidden="true">
            _
          </span>
        </span>
        <span className="cats" role="group" aria-label="Category">
          <span className="lbl">Category:</span>
          <Toggle pressed={state.category === 'all'} onClick={() => dispatch({ type: 'setCategory', value: 'all' })}>
            All
          </Toggle>
          {presentCategories.map((c) => (
            <Toggle key={c} pressed={state.category === c} onClick={() => dispatch({ type: 'setCategory', value: c })}>
              {CATEGORY_LABEL[c]}
            </Toggle>
          ))}
        </span>
      </div>

      <div className="row svc-buttons" role="group" aria-label="Services">
        {shown.map((s) => {
          const def = s.ports.find((p) => p.port === s.defaultPort);
          return (
            <Toggle
              key={s.id}
              className="svc-btn"
              pressed={state.selected.includes(s.id)}
              title={s.summary}
              onClick={() => dispatch({ type: 'toggleService', id: s.id })}
            >
              {s.button}
              {def && (
                <>
                  {' '}
                  <span className="port">
                    {def.port}
                    {def.proto === 'udp' ? 'u' : ''}
                  </span>
                </>
              )}
            </Toggle>
          );
        })}
        {shown.length === 0 && <span className="muted">No service matches “{state.search}”.</span>}
      </div>

      <div className="row selected-line">
        Selected:{' '}
        {selected.length ? (
          <>
            <b>{selected.map((s) => s.button).join(', ')}</b>{' '}
            <LinkButton onClick={() => dispatch({ type: 'clearServices' })}>[clear]</LinkButton>
          </>
        ) : (
          <span className="muted">nothing yet</span>
        )}
      </div>
    </Fieldset>
  );
}
