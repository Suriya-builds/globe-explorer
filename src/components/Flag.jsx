/** A country's flag: the image when there is one, otherwise the flag emoji. */
export default function Flag({ flag, name, className = '' }) {
  const alt = flag?.alt || `Flag of ${name}`;
  if (flag?.svg || flag?.png) return <img className={`flag ${className}`} src={flag.svg ?? flag.png} alt={alt} />;
  if (flag?.emoji) {
    return (
      <span className={`flag flag--emoji ${className}`} role="img" aria-label={alt}>
        {flag.emoji}
      </span>
    );
  }
  return (
    <span className={`flag flag--empty ${className}`} aria-hidden="true">
      🏳️
    </span>
  );
}
