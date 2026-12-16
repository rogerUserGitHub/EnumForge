import { useMemo } from 'react';
import { content } from '../content';
import { buildOutput, type OutputModel } from '../lib/output';
import { useAppState } from './useAppState';

export function useRenderedOutput(): OutputModel {
  const state = useAppState();
  return useMemo(() => buildOutput(content, state), [state]);
}
