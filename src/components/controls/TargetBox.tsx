import { useState } from 'react';
import { content } from '../../content';
import { useAppState, useDispatch } from '../../hooks/useAppState';
import { selectedInPortOrder } from '../../lib/filter';
import { servicePort } from '../../lib/output';
import { SECLISTS_OPTIONS, type Inputs } from '../../lib/state';
import { isNtHash, isPort, targetKind } from '../../lib/validate';
import type { AuthMode } from '../../schema';
import { LinkButton } from '../ui/Bevel';
import { Fieldset } from '../ui/Fieldset';
import { TextInput } from '../ui/Input';

const AUTH_LABEL: Record<AuthMode, string> = { anon: 'Anonymous', creds: 'User + password', hash: 'NT hash' };

function Err({ id, children }: { id: string; children: string }) {
  return (
    <span className="err" id={id}>
      {children}
    </span>
  );
}

export function TargetBox() {
  const state = useAppState();
  const dispatch = useDispatch();
  const [showPass, setShowPass] = useState(false);
  const set = (field: keyof Inputs) => (value: string) => dispatch({ type: 'setInput', field, value });
  const i = state.inputs;

  const selected = selectedInPortOrder(content.services, state.selected);
  const only = selected.length === 1 ? selected[0]! : undefined;
  const hashOk = selected.length === 0 || selected.some((s) => s.auth_modes.includes('hash'));

  const kind = i.target.trim() ? targetKind(i.target) : 'empty';
  const targetBad = kind === null;
  const port = only ? servicePort(state, only) : '';
  const portBad = !!only && only.ports.length > 0 && !isPort(port);
  const hashBad = state.auth === 'hash' && i.hash.trim() !== '' && !isNtHash(i.hash);

  return (
    <Fieldset n={3} title="Target">
      <div className="row fields">
        <span className="field">
          <label htmlFor="f-target">IP/host</label>
          <TextInput
            id="f-target"
            size={18}
            placeholder="10.10.10.5"
            value={i.target}
            onCommit={set('target')}
            invalid={targetBad}
            aria-describedby={targetBad ? 'e-target' : kind === 'cidr' ? 'n-target' : undefined}
          />
          {targetBad && <Err id="e-target">not an IP, hostname or CIDR</Err>}
          {kind === 'cidr' && (
            <span className="hint" id="n-target">
              range: only range-capable commands use it
            </span>
          )}
        </span>

        <span className="field">
          <label htmlFor="f-port">Port</label>
          {only && only.ports.length > 0 ? (
            <>
              <TextInput
                id="f-port"
                size={6}
                list="f-port-list"
                inputMode="numeric"
                value={port}
                onCommit={(v) => dispatch({ type: 'setPort', service: only.id, value: v === String(only.defaultPort) ? '' : v })}
                invalid={portBad}
              />
              <datalist id="f-port-list">
                {only.ports.map((p) => (
                  <option key={p.port} value={p.port}>
                    {p.port}/{p.proto}
                    {p.note ? ` ${p.note}` : ''}
                  </option>
                ))}
              </datalist>
              {portBad && <Err id="e-port">1–65535</Err>}
            </>
          ) : (
            <input
              id="f-port"
              className="sunken"
              size={10}
              disabled
              value={only ? 'n/a' : selected.length ? 'per service' : ''}
              placeholder="pick a service"
            />
          )}
        </span>

        <span className="field">
          <label htmlFor="f-domain">Domain</label>
          <TextInput id="f-domain" size={16} placeholder="example.lab" value={i.domain} onCommit={set('domain')} />
        </span>
      </div>

      <div className="row" role="radiogroup" aria-label="Auth">
        <span className="lbl">Auth</span>
        {(['anon', 'creds', 'hash'] as const).map((m) => (
          <label key={m} className="radio" title={m === 'hash' && !hashOk ? 'None of the selected services supports pass-the-hash' : undefined}>
            <input
              type="radio"
              name="auth"
              value={m}
              checked={state.auth === m}
              disabled={m === 'hash' && !hashOk}
              onChange={() => dispatch({ type: 'setAuth', value: m })}
            />{' '}
            {AUTH_LABEL[m]}
          </label>
        ))}
      </div>

      <div className="row fields">
        <span className="field">
          <label htmlFor="f-user">User</label>
          <select
            className="sunken"
            aria-label="User mode"
            value={state.userMode}
            onChange={(e) => dispatch({ type: 'setUserMode', value: e.target.value as 'single' | 'list' })}
          >
            <option value="single">single</option>
            <option value="list">list</option>
          </select>
          {state.userMode === 'single' ? (
            <TextInput id="f-user" size={16} placeholder="alice" value={i.user} onCommit={set('user')} />
          ) : (
            <TextInput id="f-user" size={16} placeholder="users.txt" value={i.userlist} onCommit={set('userlist')} />
          )}
        </span>

        {state.auth === 'hash' ? (
          <span className="field">
            <label htmlFor="f-hash">NT hash</label>
            <TextInput
              id="f-hash"
              size={34}
              placeholder="32 hex characters"
              autoComplete="off"
              value={i.hash}
              onCommit={set('hash')}
              invalid={hashBad}
            />
            {hashBad && <Err id="e-hash">32 hex characters</Err>}
          </span>
        ) : (
          <span className="field">
            <label htmlFor="f-pass">Pass</label>
            <select
              className="sunken"
              aria-label="Password mode"
              value={state.passMode}
              onChange={(e) => dispatch({ type: 'setPassMode', value: e.target.value as 'single' | 'list' | 'empty' })}
            >
              <option value="single">single</option>
              <option value="list">list</option>
              <option value="empty">empty</option>
            </select>
            {state.passMode === 'single' && (
              <>
                <TextInput
                  id="f-pass"
                  size={16}
                  type={showPass ? 'text' : 'password'}
                  autoComplete="off"
                  value={i.pass}
                  onCommit={set('pass')}
                />
                <LinkButton onClick={() => setShowPass((v) => !v)} aria-pressed={showPass}>
                  [{showPass ? 'hide' : 'show'}]
                </LinkButton>
              </>
            )}
            {state.passMode === 'list' && (
              <TextInput id="f-pass" size={16} placeholder="passwords.txt" autoComplete="off" value={i.passlist} onCommit={set('passlist')} />
            )}
            {state.passMode === 'empty' && <span className="muted">sends an empty password ('')</span>}
          </span>
        )}
      </div>

      <div className="row fields">
        <span className="field">
          <label htmlFor="f-lhost">LHOST</label>
          <TextInput id="f-lhost" size={14} placeholder="10.10.14.4" value={i.lhost} onCommit={set('lhost')} />
        </span>
        <span className="field">
          <label htmlFor="f-seclists">Wordlists</label>
          <select id="f-seclists" className="sunken" value={i.seclists} onChange={(e) => set('seclists')(e.target.value)}>
            {SECLISTS_OPTIONS.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </span>
        <span className="field">
          <label htmlFor="f-outdir">Out dir</label>
          <TextInput id="f-outdir" size={16} placeholder="loot/10.10.10.5" value={i.outdir} onCommit={set('outdir')} />
        </span>
      </div>
    </Fieldset>
  );
}
