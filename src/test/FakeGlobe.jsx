import { useImperativeHandle } from 'react';
import { vi } from 'vitest';

/**
 * Stand-in for react-globe.gl in tests. jsdom has no WebGL, so the real globe
 * can't render here. This fake draws each polygon as a button, so tests can
 * "hover" and "click" countries, and it records the props and camera calls.
 */
export const globeCalls = { pointOfView: vi.fn(), controls: { autoRotate: false }, lastProps: null };

export function resetGlobeCalls() {
  globeCalls.pointOfView.mockClear();
  globeCalls.controls = { autoRotate: false };
  globeCalls.lastProps = null;
}

export default function FakeGlobe({ ref, ...props }) {
  globeCalls.lastProps = props;
  useImperativeHandle(ref, () => ({
    pointOfView: globeCalls.pointOfView,
    controls: () => globeCalls.controls,
  }));
  return (
    <div data-testid="globe" data-width={props.width} data-height={props.height}>
      {(props.polygonsData ?? []).map((f) => (
        <button
          key={f.properties.ADMIN}
          type="button"
          data-testid={`polygon-${f.properties.ADMIN}`}
          data-color={props.polygonCapColor?.(f)}
          data-altitude={props.polygonAltitude?.(f)}
          onMouseEnter={() => props.onPolygonHover?.(f)}
          onMouseLeave={() => props.onPolygonHover?.(null)}
          onClick={() => props.onPolygonClick?.(f)}
        >
          {f.properties.ADMIN}
        </button>
      ))}
      <span data-testid="rings">{JSON.stringify(props.ringsData)}</span>
      <span data-testid="arcs">{JSON.stringify(props.arcsData)}</span>
    </div>
  );
}
