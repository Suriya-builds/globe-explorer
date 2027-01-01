import { useEffect, useMemo, useRef } from 'react';
import Globe from 'react-globe.gl';
import { Color, Mesh, MeshPhongMaterial, SphereGeometry, TextureLoader } from 'three';
import { getFeatureCode, getFeatureName } from '../utils/countryCodes';
import { countryColor, HOVER_COLOR, QUIZ_RIGHT_COLOR, QUIZ_WRONG_COLOR, SELECTED_COLOR, withAlpha } from '../utils/colors';
import { countryLabelHtml } from '../utils/html';
import { formatCompact } from '../utils/format';
import { EARTH_TEXTURES } from '../utils/textures';

/**
 * The 3D globe itself (wraps react-globe.gl, which wraps three.js).
 *
 * It is "controlled": App owns which country is hovered/selected and passes
 * it in; the globe reports mouse events back through onHover/onSelect.
 * This file is lazy-loaded, so three.js only downloads when it's needed.
 *
 * Looks: a satellite photo of Earth with relief, shiny oceans, a slowly
 * drifting cloud layer and an atmosphere glow, floating on the page's own
 * painted sky (the canvas is see-through). Country shapes
 * sit on top: invisible in Satellite mode (borders only), coloured otherwise.
 */
export default function GlobeView({
  features,
  index,
  colorMode,
  hoveredCode,
  selectedCode,
  marks,
  arc,
  onHover,
  onSelect,
  focus,
  autoRotate,
  reducedMotion,
  width,
  height,
  showLabels = true,
  zoomable = true,
}) {
  const globeRef = useRef(null);
  const satellite = colorMode === 'satellite';

  // Phong material so the sun makes the oceans glint (the water map marks where water is).
  const globeMaterial = useMemo(() => {
    const material = new MeshPhongMaterial({ shininess: 14 });
    material.specular = new Color('#5a6f86');
    material.bumpScale = 6;
    try {
      material.specularMap = new TextureLoader().load(EARTH_TEXTURES.water);
    } catch {
      // no texture: oceans just won't shine
    }
    return material;
  }, []);

  useEffect(() => () => {
    globeMaterial.specularMap?.dispose?.();
    globeMaterial.dispose?.();
  }, [globeMaterial]);

  // Start a little above India, slightly zoomed out.
  useEffect(() => {
    globeRef.current?.pointOfView({ lat: 20, lng: 78, altitude: 2.4 }, 0);
  }, []);

  // A thin cloud shell just above the surface that drifts on its own.
  useEffect(() => {
    const globe = globeRef.current;
    const scene = globe?.scene?.();
    const radius = globe?.getGlobeRadius?.();
    if (!scene || !radius) return undefined;
    const texture = new TextureLoader().load(EARTH_TEXTURES.clouds);
    const clouds = new Mesh(
      new SphereGeometry(radius * 1.006, 64, 64),
      new MeshPhongMaterial({ color: '#ffffff', alphaMap: texture, transparent: true, opacity: 0.85, depthWrite: false }),
    );
    clouds.renderOrder = 1;
    scene.add(clouds);
    let frame = 0;
    const drift = () => {
      clouds.rotation.y += 0.00012;
      frame = requestAnimationFrame(drift);
    };
    if (!reducedMotion) frame = requestAnimationFrame(drift);
    return () => {
      cancelAnimationFrame(frame);
      scene.remove(clouds);
      clouds.geometry.dispose();
      clouds.material.dispose();
      texture.dispose();
    };
  }, [reducedMotion]);

  // Auto-rotation lives on the orbit controls that react-globe.gl exposes.
  useEffect(() => {
    const controls = globeRef.current?.controls?.();
    if (!controls) return;
    controls.autoRotate = autoRotate && !reducedMotion;
    controls.autoRotateSpeed = 0.35;
    controls.enableDamping = true;
  }, [autoRotate, reducedMotion]);

  // No zooming where the globe is only scenery (the home page), so the
  // mouse wheel and touch scroll the page instead of zooming the Earth.
  useEffect(() => {
    const controls = globeRef.current?.controls?.();
    if (controls) controls.enableZoom = zoomable;
  }, [zoomable]);

  // Fly the camera to the selected country.
  useEffect(() => {
    if (!focus) return;
    globeRef.current?.pointOfView({ lat: focus.lat, lng: focus.lng, altitude: 1.7 }, reducedMotion ? 0 : 1200);
  }, [focus, reducedMotion]);

  // A pulsing ring marks the selected country (also works for tiny countries with no shape).
  const rings = useMemo(() => (focus ? [{ lat: focus.lat, lng: focus.lng }] : []), [focus]);

  // A dashed arc from the guess to the right answer after a globe round.
  const arcs = useMemo(
    () => (arc ? [{ startLat: arc.from.lat, startLng: arc.from.lng, endLat: arc.to.lat, endLng: arc.to.lng }] : []),
    [arc],
  );

  const markColor = (code) => {
    const mark = code && marks?.[code];
    if (mark === 'right') return withAlpha(QUIZ_RIGHT_COLOR, 0.75);
    if (mark === 'wrong') return withAlpha(QUIZ_WRONG_COLOR, 0.75);
    return null;
  };

  const capColor = (feature) => {
    const code = getFeatureCode(feature);
    const marked = markColor(code);
    if (marked) return marked;
    if (code && code === selectedCode) return withAlpha(SELECTED_COLOR, satellite ? 0.5 : 0.9);
    if (code && code === hoveredCode) return withAlpha(HOVER_COLOR, satellite ? 0.35 : 0.9);
    return satellite ? 'rgba(0, 0, 0, 0)' : withAlpha(countryColor(index.get(code), colorMode), 0.6);
  };

  const altitude = (feature) => {
    const code = getFeatureCode(feature);
    if (code && (code === selectedCode || marks?.[code])) return 0.04;
    if (code && code === hoveredCode) return 0.02;
    return 0.006;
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
      backgroundColor="rgba(0, 0, 0, 0)"
      globeImageUrl={EARTH_TEXTURES.day}
      bumpImageUrl={EARTH_TEXTURES.bump}
      globeMaterial={globeMaterial}
      showAtmosphere
      atmosphereColor="#9fdcff"
      atmosphereAltitude={0.2}
      showGraticules={!satellite}
      polygonsData={features}
      polygonCapColor={capColor}
      polygonSideColor={() => (satellite ? 'rgba(0, 0, 0, 0)' : 'rgba(15, 23, 42, 0.35)')}
      polygonStrokeColor={() => (satellite ? 'rgba(255, 255, 255, 0.28)' : 'rgba(226, 232, 240, 0.45)')}
      polygonAltitude={altitude}
      polygonsTransitionDuration={reducedMotion ? 0 : 250}
      polygonLabel={showLabels ? label : () => null}
      onPolygonHover={(feature) => onHover(feature ? getFeatureCode(feature) : null)}
      onPolygonClick={(feature) => {
        const code = getFeatureCode(feature);
        if (code) onSelect(code);
      }}
      ringsData={rings}
      ringColor={() => (t) => `rgba(255, 200, 61, ${1 - t})`}
      ringMaxRadius={4}
      ringPropagationSpeed={reducedMotion ? 0 : 2.5}
      ringRepeatPeriod={900}
      arcsData={arcs}
      arcColor={() => ['rgba(240, 56, 74, 0.95)', 'rgba(47, 217, 155, 0.95)']}
      arcStroke={0.6}
      arcAltitudeAutoScale={0.4}
      arcDashLength={0.35}
      arcDashGap={0.08}
      arcDashAnimateTime={reducedMotion ? 0 : 1600}
    />
  );
}
