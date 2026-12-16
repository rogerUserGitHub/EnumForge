import { useEffect, useState } from 'react';
import { ANNOUNCE_EVENT } from '../hooks/useCopy';

/** Screen-reader announcements ("Copied"). */
export function Announcer() {
  const [msg, setMsg] = useState('');
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    const on = (e: Event) => {
      setMsg((e as CustomEvent<string>).detail);
      clearTimeout(t);
      t = setTimeout(() => setMsg(''), 1500);
    };
    window.addEventListener(ANNOUNCE_EVENT, on);
    return () => {
      window.removeEventListener(ANNOUNCE_EVENT, on);
      clearTimeout(t);
    };
  }, []);
  return (
    <div className="sr-only" role="status" aria-live="polite">
      {msg}
    </div>
  );
}
