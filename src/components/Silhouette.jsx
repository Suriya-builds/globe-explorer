import { useMemo } from 'react';
import { outlinePath } from '../utils/outline';

/** A country's outline as a filled shape, with no name on it. */
export default function Silhouette({ geometry, className = '' }) {
  const d = useMemo(() => outlinePath(geometry, 200, 150), [geometry]);
  if (!d) return null;
  return (
    <svg className={`silhouette ${className}`} viewBox="0 0 200 150" role="img" aria-label="The mystery shape">
      <path d={d} fillRule="evenodd" />
    </svg>
  );
}
