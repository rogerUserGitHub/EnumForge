import { createContext, useContext, useEffect, useReducer, type Dispatch, type ReactNode } from 'react';
import { serviceIds } from '../content';
import { applyFragment, initialState, parseFragment, reducer, serializeFragment, type Action, type AppState } from '../lib/state';
import { loadState, saveState } from '../lib/storage';

const StateCtx = createContext<AppState | null>(null);
const DispatchCtx = createContext<Dispatch<Action> | null>(null);

function init(): AppState {
  return applyFragment(loadState(initialState()), parseFragment(window.location.hash), serviceIds);
}

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, init);

  // Persist (session/local storage; never secrets) and mirror the shareable part into the fragment.
  useEffect(() => {
    saveState(state);
    const frag = serializeFragment(state);
    const url = window.location.pathname + window.location.search + (frag ? `#${frag}` : '');
    if (url !== window.location.pathname + window.location.search + window.location.hash) {
      window.history.replaceState(null, '', url);
    }
  }, [state]);

  // Links like /#smb or a pasted fragment update the tool.
  useEffect(() => {
    const onHash = () => dispatch({ type: 'merge', patch: applyFragment(state, parseFragment(window.location.hash), serviceIds) });
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [state]);

  return (
    <StateCtx.Provider value={state}>
      <DispatchCtx.Provider value={dispatch}>{children}</DispatchCtx.Provider>
    </StateCtx.Provider>
  );
}

export function useAppState(): AppState {
  const s = useContext(StateCtx);
  if (!s) throw new Error('useAppState outside AppStateProvider');
  return s;
}

export function useDispatch(): Dispatch<Action> {
  const d = useContext(DispatchCtx);
  if (!d) throw new Error('useDispatch outside AppStateProvider');
  return d;
}
