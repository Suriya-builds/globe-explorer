/**
 * Hand-drawn game icons: white shapes with a thick ink outline, so they read
 * like the stamps and tickets around them (and look the same on every phone,
 * unlike emoji).
 */
const PATHS = {
  pinpoint: (
    <>
      <path d="M12 22s7-7.1 7-12.6a7 7 0 0 0-14 0C5 14.9 12 22 12 22z" />
      <circle cx="12" cy="9.4" r="2.6" className="mode-icon__ink" />
    </>
  ),
  silhouette: <path d="M4.5 9 8 5.5l3.2 1.8 3.6-1.5 3.9 3.4-1.6 3.1 1.6 3.6-3.8 2.6-3-1.7-3.3 2.3-3.2-3 .9-3.2z" />,
  flags: (
    <>
      <path d="M6.5 4.5h11.5l-2.6 4 2.6 4H6.5z" />
      <path d="M6.5 3v18.5" className="mode-icon__line" />
    </>
  ),
  higherlower: (
    <>
      <path d="M7.5 3.5 3 9h3v11.5h3V9h3z" />
      <path d="M16.5 20.5 21 15h-3V3.5h-3V15h-3z" />
    </>
  ),
  capitals: (
    <>
      <path d="M2.8 9 12 3.5 21.2 9z" />
      <path d="M4.5 10.5h3v7.5h-3zM10.5 10.5h3v7.5h-3zM16.5 10.5h3v7.5h-3z" />
      <path d="M2.5 19.2h19v2.3h-19z" />
    </>
  ),
  mystery: (
    <>
      <circle cx="10" cy="10" r="6.3" />
      <path d="M14.6 14.6 20.5 20.5" className="mode-icon__line mode-icon__line--thick" />
      <path d="M8.4 8.6a1.8 1.8 0 1 1 2.4 1.7c-.6.3-.8.6-.8 1.3" className="mode-icon__line mode-icon__line--thin" />
      <circle cx="10" cy="13.4" r=".9" className="mode-icon__ink" />
    </>
  ),
  blitz: <path d="M13.5 2 4.5 13.8h6.2L9.6 22l9.2-12.2h-6.3z" />,
  daily: (
    <>
      <circle cx="12" cy="12" r="4.6" />
      <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" className="mode-icon__line" />
    </>
  ),
  tour: <path d="M21 3 3 10.6l6.8 2.6L12.4 20z M21 3 9.8 13.2" />,
};

export default function ModeIcon({ mode, className = '' }) {
  const shape = PATHS[mode] ?? PATHS.pinpoint;
  return (
    <svg className={`mode-icon ${className}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {shape}
    </svg>
  );
}
