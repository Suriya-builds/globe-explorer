import { useEffect, useState } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';

/** True when the user asked their OS for less motion: we then stop auto-rotation. */
export function useReducedMotion() {
  const supported = typeof window !== 'undefined' && typeof window.matchMedia === 'function';
  const [reduced, setReduced] = useState(() => (supported ? window.matchMedia(QUERY).matches : false));
  useEffect(() => {
    if (!supported) return undefined;
    const mq = window.matchMedia(QUERY);
    const onChange = (e) => setReduced(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, [supported]);
  return reduced;
}
