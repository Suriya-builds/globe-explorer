const COLORS = ['var(--red)', 'var(--blue)', 'var(--sun)', 'var(--mint)', 'var(--pink)', '#fff'];

// Fixed scatter (no randomness in render): spread by simple number patterns.
const PIECES = Array.from({ length: 48 }, (_, i) => ({
  left: (i * 37) % 100,
  delay: ((i * 13) % 20) / 40,
  spin: (i * 73) % 360,
  drift: ((i * 29) % 21) - 10,
  wide: i % 3 === 0,
  color: COLORS[i % COLORS.length],
}));

/** A burst of paper confetti. Remount it (change its key) to fire again. */
export default function Confetti({ count = 48 }) {
  return (
    <div className="confetti" aria-hidden="true">
      {PIECES.slice(0, count).map((p, i) => (
        <span
          key={i}
          className={p.wide ? 'is-wide' : undefined}
          style={{
            left: `${p.left}%`,
            background: p.color,
            animationDelay: `${p.delay}s`,
            '--spin': `${p.spin}deg`,
            '--drift': `${p.drift}vw`,
          }}
        />
      ))}
    </div>
  );
}
