import { useEffect, useMemo, useRef, useState } from 'react';
import Globe from 'react-globe.gl';
import { CanvasTexture, Color, Mesh, MeshPhongMaterial, NearestFilter, SRGBColorSpace, SphereGeometry, TextureLoader } from 'three';
import { paintGlobe } from '../utils/drawnGlobes';
import { getFeatureCode, getFeatureName } from '../utils/countryCodes';
import { countryColor, HOVER_COLOR, QUIZ_RIGHT_COLOR, QUIZ_WRONG_COLOR, SELECTED_COLOR, withAlpha } from '../utils/colors';
import { countryLabelHtml } from '../utils/html';
import { formatCompact } from '../utils/format';
import { EARTH_TEXTURES } from '../utils/textures';
import { GLOBE_STYLES, PIN_STYLES } from '../utils/shop';

// Earth images are loaded once and shared, so switching styles back and forth is instant.
const textureCache = new Map();
function loadTexture(url, color = false) {
  if (!textureCache.has(url)) {
    try {
      const texture = new TextureLoader().load(url);
      texture.name = url;
      if (color) texture.colorSpace = SRGBColorSpace;
      textureCache.set(url, texture);
    } catch {
      textureCache.set(url, null); // no texture: that part of the look is skipped
    }
  }
  return textureCache.get(url);
}

// Drawn maps are big, so only the two most recent stay in memory.
const drawnCache = new Map();
function drawnTexture(style, features) {
  const key = style.drawn;
  if (drawnCache.has(key)) return drawnCache.get(key);
  const canvas = paintGlobe(key, features, { width: 2048 });
  if (!canvas) return null;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  if (style.sharp) {
    texture.magFilter = NearestFilter;
    texture.minFilter = NearestFilter;
    texture.generateMipmaps = false;
  }
  texture.anisotropy = 4;
  drawnCache.set(key, texture);
  while (drawnCache.size > 2) {
    const [oldKey, old] = drawnCache.entries().next().value;
    drawnCache.delete(oldKey);
    old?.dispose?.();
  }
  return texture;
}

/** Dresses the globe's material in a style from GLOBE_STYLES. */
function applyGlobeStyle(material, style, features) {
  if (style.drawn) {
    const map = drawnTexture(style, features);
    if (map) {
      // a drawn map: no relief, flat cartoon colours that stay bright on the night side
      material.map = map;
      material.bumpMap = null;
      material.specularMap = null;
      material.specular = new Color(style.shine ? '#3a3a3a' : '#000000');
      material.color = new Color('#ffffff');
      material.emissiveMap = map;
      material.emissive = new Color('#ffffff').multiplyScalar(style.lit ?? 0.4);
      material.needsUpdate = true;
      return;
    }
    style = { image: 'day', tint: '#ffffff', shine: true }; // no canvas: the photo instead
  }
  material.map = loadTexture(EARTH_TEXTURES[style.image] ?? EARTH_TEXTURES.day, true);
  material.bumpMap = style.image === 'day' ? loadTexture(EARTH_TEXTURES.bump) : null;
  material.bumpScale = 6;
  material.specularMap = style.shine ? loadTexture(EARTH_TEXTURES.water) : null;
  material.specular = new Color(style.shine ? '#5a6f86' : '#000000');
  material.color = new Color(style.tint);
  // A glowing style lights its own picture, so it shows up against the dark sky
  material.emissiveMap = style.glow ? material.map : null;
  material.emissive = new Color(style.glow ?? '#000000');
  material.needsUpdate = true;
}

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
  globeSkin = 'globe-classic',
  pinSkin = 'pin-sun',
  journey = null,
  highlight = null,
  mastery = null,
  thinClouds = false,
}) {
  const style = GLOBE_STYLES[globeSkin] ?? GLOBE_STYLES['globe-classic'];
  const pin = PIN_STYLES[pinSkin] ?? PIN_STYLES['pin-sun'];
  const cloudsRef = useRef(null);
  const globeRef = useRef(null);
  const satellite = colorMode === 'satellite';

  // One Phong material for the whole life of the globe; the chosen style's
  // photo, relief, ocean glint and tint are put on it (see applyGlobeStyle).
  const [globeMaterial] = useState(() => new MeshPhongMaterial({ shininess: 14 }));
  useEffect(() => applyGlobeStyle(globeMaterial, style, features), [globeMaterial, style, features]);
  useEffect(() => () => globeMaterial.dispose?.(), [globeMaterial]);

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
    cloudsRef.current = clouds;
    let frame = 0;
    const drift = () => {
      clouds.rotation.y += 0.00012;
      frame = requestAnimationFrame(drift);
    };
    if (!reducedMotion) frame = requestAnimationFrame(drift);
    return () => {
      cancelAnimationFrame(frame);
      cloudsRef.current = null;
      scene.remove(clouds);
      clouds.geometry.dispose();
      clouds.material.dispose();
      texture.dispose();
    };
  }, [reducedMotion]);

  // Thinner clouds on the styled globes, none on Neon, thin in games.
  useEffect(() => {
    const clouds = cloudsRef.current;
    if (!clouds) return;
    clouds.visible = style.clouds > 0;
    // In games the clouds thin out, so borders and small countries stay easy to see.
    clouds.material.opacity = style.clouds * (thinClouds ? 0.35 : 1);
  }, [style, reducedMotion, thinClouds]);

  // Smooth handling: the globe glides to a stop after a drag (damping), turns
  // a little slower per pixel and zooms in gentler steps. Phones with very
  // dense screens draw at 2x at most, which keeps dragging fluid.
  useEffect(() => {
    const globe = globeRef.current;
    const controls = globe?.controls?.();
    if (controls) {
      controls.enableDamping = true;
      controls.dampingFactor = 0.07;
      controls.rotateSpeed = 0.55;
      controls.zoomSpeed = 0.6;
    }
    const renderer = globe?.renderer?.();
    if (renderer?.setPixelRatio && typeof window !== 'undefined') {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    }
  }, []);

  // Auto-rotation lives on the orbit controls that react-globe.gl exposes.
  useEffect(() => {
    const controls = globeRef.current?.controls?.();
    if (!controls) return;
    controls.autoRotate = autoRotate && !reducedMotion;
    controls.autoRotateSpeed = 0.35;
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
    globeRef.current?.pointOfView({ lat: focus.lat, lng: focus.lng, altitude: focus.altitude ?? 1.7 }, reducedMotion ? 0 : 1500);
  }, [focus, reducedMotion]);

  // A pulsing ring marks the selected country (also works for tiny countries with no shape).
  const rings = useMemo(() => (focus && !focus.noRing ? [{ lat: focus.lat, lng: focus.lng }] : []), [focus]);

  // A dashed arc from the guess to the right answer after a globe round,
  // and on the World Tour the flight path between continents: flown legs in
  // solid gold, the next flight dashed and moving, the rest faint.
  const arcs = useMemo(() => {
    const out = [];
    if (arc) out.push({ startLat: arc.from.lat, startLng: arc.from.lng, endLat: arc.to.lat, endLng: arc.to.lng, color: pin.arc, dash: 0.35, gap: 0.08, time: 1600 });
    for (const a of journey?.arcs ?? []) {
      const look =
        a.state === 'flown'
          ? { color: ['rgba(255, 200, 61, 0.95)', 'rgba(255, 236, 160, 0.95)'], dash: 1, gap: 0, time: 0, stroke: 0.9 }
          : a.state === 'next'
            ? { color: ['rgba(255, 255, 255, 0.95)', 'rgba(255, 200, 61, 0.95)'], dash: 0.25, gap: 0.12, time: 2200, stroke: 0.7 }
            : { color: 'rgba(255, 255, 255, 0.35)', dash: 0.08, gap: 0.08, time: 0, stroke: 0.4 };
      out.push({ startLat: a.from.lat, startLng: a.from.lng, endLat: a.to.lat, endLng: a.to.lng, ...look });
    }
    return out;
  }, [arc, journey, pin]);

  // Continent names on the tour route
  const labels = useMemo(() => journey?.stops ?? [], [journey]);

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
    if (code && highlight?.codes?.has(code)) return withAlpha(highlight.color, 0.45);
    if (code && code === hoveredCode) return withAlpha(HOVER_COLOR, satellite ? 0.35 : 0.9);
    return satellite ? 'rgba(0, 0, 0, 0)' : withAlpha(countryColor(index.get(code), colorMode, mastery?.[code]), colorMode === 'mastery' ? 0.75 : 0.6);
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
      globeMaterial={globeMaterial}
      showAtmosphere
      atmosphereColor={style.atmosphere}
      atmosphereAltitude={0.2}
      showGraticules={!satellite}
      polygonsData={features}
      polygonCapColor={capColor}
      polygonSideColor={() => (satellite ? 'rgba(0, 0, 0, 0)' : 'rgba(15, 23, 42, 0.35)')}
      polygonStrokeColor={() => (satellite ? style.stroke : 'rgba(226, 232, 240, 0.45)')}
      polygonAltitude={altitude}
      polygonsTransitionDuration={reducedMotion ? 0 : 250}
      polygonLabel={showLabels ? label : () => null}
      onPolygonHover={(feature) => onHover(feature ? getFeatureCode(feature) : null)}
      onPolygonClick={(feature) => {
        const code = getFeatureCode(feature);
        if (code) onSelect(code);
      }}
      ringsData={rings}
      ringColor={() => (t) => `rgba(${pin.ring}, ${1 - t})`}
      ringMaxRadius={4}
      ringPropagationSpeed={reducedMotion ? 0 : 2.5}
      ringRepeatPeriod={900}
      arcsData={arcs}
      arcColor={(d) => d.color}
      arcStroke={(d) => d.stroke ?? 0.6}
      arcAltitudeAutoScale={0.4}
      arcDashLength={(d) => d.dash}
      arcDashGap={(d) => d.gap}
      arcDashAnimateTime={(d) => (reducedMotion ? 0 : d.time)}
      labelsData={labels}
      labelLat={(d) => d.lat}
      labelLng={(d) => d.lng}
      labelText={(d) => d.name}
      labelSize={(d) => (d.current ? 2.2 : 1.6)}
      labelDotRadius={(d) => (d.current ? 0.9 : 0.6)}
      labelColor={(d) => (d.state === 'done' ? 'rgba(255, 200, 61, 1)' : d.state === 'locked' ? 'rgba(255, 255, 255, 0.55)' : 'rgba(255, 255, 255, 1)')}
      labelResolution={2}
      labelAltitude={0.012}
    />
  );
}
