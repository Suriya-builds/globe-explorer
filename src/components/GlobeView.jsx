import { useEffect, useMemo, useRef } from 'react';
import Globe from 'react-globe.gl';
import { MeshPhongMaterial, Color } from 'three';
import { getFeatureCode, getFeatureName } from '../utils/countryCodes';
import { countryColor, HOVER_COLOR, SELECTED_COLOR, withAlpha } from '../utils/colors';
import { countryLabelHtml } from '../utils/html';
import { formatCompact } from '../utils/format';

/**
 * The 3D globe itself (wraps react-globe.gl, which wraps three.js).
 *
 * It is "controlled": App owns which country is hovered/selected and passes
 * it in; the globe reports mouse events back through onHover/onSelect.
 * This file is lazy-loaded, so three.js only downloads when it's needed.
 */
export default function GlobeView({
  features,
  index,
  colorMode,
  hoveredCode,
  selectedCode,
  onHover,
  onSelect,
  focus,
  autoRotate,
  reducedMotion,
  width,
  height,
}) {
  const globeRef = useRef(null);

  // A plain dark-blue ocean. (No texture image, so nothing extra to download.)
  const globeMaterial = useMemo(
    () => new MeshPhongMaterial({ color: new Color('#0b1d3a'), emissive: new Color('#06122a'), shininess: 8 }),
    [],
  );

  // Start a little above India, slightly zoomed out.
  useEffect(() => {
    globeRef.current?.pointOfView({ lat: 20, lng: 78, altitude: 2.4 }, 0);
  }, []);

  // Auto-rotation lives on the orbit controls that react-globe.gl exposes.
  useEffect(() => {
    const controls = globeRef.current?.controls?.();
    if (!controls) return;
    controls.autoRotate = autoRotate && !reducedMotion;
    controls.autoRotateSpeed = 0.45;
    controls.enableDamping = true;
  }, [autoRotate, reducedMotion]);

  // Fly the camera to the selected country.
  useEffect(() => {
    if (!focus) return;
    globeRef.current?.pointOfView({ lat: focus.lat, lng: focus.lng, altitude: 1.7 }, reducedMotion ? 0 : 1200);
  }, [focus, reducedMotion]);

  // A pulsing ring marks the selected country (also works for tiny countries with no shape).
  const rings = useMemo(() => (focus ? [{ lat: focus.lat, lng: focus.lng }] : []), [focus]);

  const capColor = (feature) => {
    const code = getFeatureCode(feature);
    if (code && code === selectedCode) return SELECTED_COLOR;
    if (code && code === hoveredCode) return HOVER_COLOR;
    return withAlpha(countryColor(index.get(code), colorMode), 0.85);
  };

  const altitude = (feature) => {
    const code = getFeatureCode(feature);
    if (code && code === selectedCode) return 0.06;
    if (code && code === hoveredCode) return 0.03;
    return 0.008;
  };

  const label = (feature) => {
    const entry = index.get(getFeatureCode(feature));
    return countryLabelHtml(entry, getFeatureName(feature), entry?.population ? formatCompact(entry.population) : null);
  };

  return (
    <Globe
      ref={globeRef}
      width={width}
      height={height}
      backgroundColor="rgba(0,0,0,0)"
      globeMaterial={globeMaterial}
      showAtmosphere
      atmosphereColor="#7dd3fc"
      atmosphereAltitude={0.18}
      showGraticules
      polygonsData={features}
      polygonCapColor={capColor}
      polygonSideColor={() => 'rgba(15, 23, 42, 0.55)'}
      polygonStrokeColor={() => 'rgba(226, 232, 240, 0.35)'}
      polygonAltitude={altitude}
      polygonsTransitionDuration={reducedMotion ? 0 : 250}
      polygonLabel={label}
      onPolygonHover={(feature) => onHover(feature ? getFeatureCode(feature) : null)}
      onPolygonClick={(feature) => {
        const code = getFeatureCode(feature);
        if (code) onSelect(code);
      }}
      ringsData={rings}
      ringColor={() => (t) => `rgba(244, 114, 182, ${1 - t})`}
      ringMaxRadius={4}
      ringPropagationSpeed={reducedMotion ? 0 : 2.5}
      ringRepeatPeriod={900}
    />
  );
}
