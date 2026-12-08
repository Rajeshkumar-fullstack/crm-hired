import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { errorText } from '../../api/client';

// Loads data and gives back { data, state, error, reload, setData } (plus loading and err, the raw error,
// so pages can tell "no access" and "not found" apart).
// state is 'loading' | 'data' | 'empty' | 'error' – feeds StateView.
// Only the newest request wins: an older, slower reply (for example while typing a search)
// never overwrites a newer one.
export default function useLoad(fn, deps = [], isEmpty = (d) => Array.isArray(d) && d.length === 0) {
  const [data, setData] = useState(null);
  const [state, setState] = useState('loading');
  const [error, setError] = useState('');
  const [err, setErr] = useState(null);
  const seq = useRef(0);
  const fnRef = useRef(fn);
  const emptyRef = useRef(isEmpty);
  useLayoutEffect(() => { fnRef.current = fn; emptyRef.current = isEmpty; });

  const reload = useCallback(async () => {
    const mine = ++seq.current;
    setState('loading');
    try {
      const d = await fnRef.current();
      if (mine !== seq.current) return;
      setData(d);
      setErr(null);
      setState(emptyRef.current(d) ? 'empty' : 'data');
    } catch (e) {
      if (mine !== seq.current) return;
      setError(errorText(e));
      setErr(e);
      setState('error');
    }
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { reload(); }, [reload, ...deps]);
  return { data, setData, state, error, err: state === 'error' ? err : null, loading: state === 'loading', reload };
}
