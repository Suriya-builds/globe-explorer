import { COLOR_MODES, legendFor } from '../utils/colors';

/** Bottom-left box: map style switch, legend, and the rotate toggle. */
export default function Controls({ colorMode, onColorModeChange, autoRotate, onAutoRotateChange, rotateDisabled }) {
  return (
    <section className="controls" aria-label="Globe controls">
      <div className="segmented" role="radiogroup" aria-label="Map style">
        {Object.entries(COLOR_MODES).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={colorMode === value}
            className={`segmented__btn${colorMode === value ? ' is-on' : ''}`}
            onClick={() => onColorModeChange(value)}
          >
            {label}
          </button>
        ))}
      </div>
      {legendFor(colorMode).length > 0 && (
        <ul className="legend" aria-label={`${COLOR_MODES[colorMode]} legend`}>
          {legendFor(colorMode).map(({ label, color }) => (
            <li key={label}>
              <span className="legend__swatch" style={{ background: color }} aria-hidden="true" />
              {label}
            </li>
          ))}
        </ul>
      )}
      <label className="toggle">
        <input
          type="checkbox"
          checked={autoRotate}
          disabled={rotateDisabled}
          onChange={(e) => onAutoRotateChange(e.target.checked)}
        />
        Auto-rotate
      </label>
    </section>
  );
}
