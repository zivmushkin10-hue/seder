import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { ApiError } from '../types';

export interface Loaded<T> {
  data: T | undefined;
  error: string | null; // ApiErrorCode
  loading: boolean;
  reload: () => void;
  set: (v: T) => void;
}
/** Runs an async loader when deps change. Keeps the previous data visible while reloading, but not after a failure of other deps. */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[]): Loaded<T> {
  const [state, setState] = useState<{ data: T | undefined; error: string | null; loading: boolean }>({ data: undefined, error: null, loading: true });
  const [tick, setTick] = useState(0);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const dataOf = useRef<unknown[] | null>(null); // the deps that `data` belongs to
  useEffect(() => {
    let live = true;
    const same = () => !!dataOf.current && dataOf.current.every((d, i) => d === deps[i]);
    setState((s) => ({ ...s, loading: true, error: null }));
    fnRef.current().then(
      (data) => live && ((dataOf.current = deps), setState({ data, error: null, loading: false })),
      (e) => live && setState((s) => ({ data: same() ? s.data : undefined, error: e instanceof ApiError ? e.code : 'unknown', loading: false })),
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  // when the connection returns, whatever could not be loaded is loaded without a press
  useEffect(() => {
    if (state.error !== 'network') return;
    const again = () => setTick((t) => t + 1);
    window.addEventListener('online', again);
    return () => window.removeEventListener('online', again);
  }, [state.error]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  const set = useCallback((v: T) => setState({ data: v, error: null, loading: false }), []);
  return { ...state, reload, set };
}
