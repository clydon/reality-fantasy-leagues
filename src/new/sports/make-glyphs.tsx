// Make a game's pictograms (docs/design-round/make-a-game-journey.md round 3: "each square drawn as the answer you'll give"):
// solid shapes on a 48 grid, the gallery's pictogram weight, in the current colour. One per kind of thing a game counts; the
// mock's own (round 3) plus each sport's.

const KNOCK = "var(--card)";

const G: Record<string, React.ReactNode> = {
  football: (
    <>
      <path d="M24 8c11 0 19 7 21 16-2 9-10 16-21 16S5 33 3 24C5 15 13 8 24 8z" />
      <path fill={KNOCK} d="M15 22.6h18v2.8H15zM19 18.6h2.4v10.8H19zM23 18.6h2.4v10.8H23zM27 18.6h2.4v10.8H27z" />
    </>
  ),
  goalposts: <path d="M21.4 30h5.2v15h-5.2zM8 4h4.6v22h22.8V4H40v26.6H8z" />,
  sack: <path d="M24 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM12 42V30a12 11 0 0 1 24 0v12zM2 24l8 2-6 6zM46 24l-8 2 6 6z" />,
  fumble: <path d="M22 17c8 0 14 4 14 9s-6 9-14 9S8 31 8 26s6-9 14-9zM38 8l4 2-3 4zM42 20l5 1-4 3zM34 4l1 5-4-2z" transform="rotate(-20 22 26)" />,
  shield: (
    <>
      <path d="M24 3l17 6v13c0 11-7 19-17 23C14 41 7 33 7 22V9z" />
      <ellipse fill={KNOCK} cx="24" cy="22" rx="9" ry="6" transform="rotate(-30 24 22)" />
    </>
  ),
  person: <path d="M24 8a8 8 0 1 1 0 16 8 8 0 0 1 0-16zM10 42v-6a14 12 0 0 1 28 0v6z" />,
  homer: (
    <>
      <path d="M4 44C10 24 24 10 44 6" fill="none" stroke="currentColor" strokeWidth="4" />
      <circle cx="40" cy="9" r="6" />
      <path d="M4 40h12v4H4z" />
    </>
  ),
  bat: (
    <>
      <path d="M40 4l4 4-26 26-6-2-2-6z" />
      <circle cx="10" cy="40" r="5" />
    </>
  ),
  walk: <path d="M24 6a18 18 0 1 1 0 36 18 18 0 0 1 0-36zM24 13a11 11 0 1 0 0 22 11 11 0 0 0 0-22z" fillRule="evenodd" />,
  steal: <path d="M8 14h26v-6l10 9-10 9v-6H8zM40 34H14v6L4 31l10-9v6h26z" />,
  strikeout: <path d="M10 6h7v14l13-14h9L24 22l16 20h-9L17 26v16h-7z" />,
  three: <path d="M12 8h22l-9 11c7 1 11 5 11 11 0 7-6 12-14 12-5 0-9-2-12-5l4-5c2 2 5 4 8 4 4 0 6-2 6-6s-3-6-7-6h-4v-5l8-9H12z" />,
  dunk: (
    <>
      <circle cx="24" cy="8" r="6" />
      <path d="M6 18h36v4H6zM11 22l4 20h4l-2-16h3l1 16h6l1-16h3l-2 16h4l4-20z" />
    </>
  ),
  block: <path d="M14 44V24c0-2 3-2 3 0v4V10c0-2 4-2 4 0v16V7c0-2 4-2 4 0v19V10c0-2 4-2 4 0v18l3-5c1-2 4-1 3 1l-5 12c-2 5-5 8-10 8z" />,
  puck: (
    <>
      <path d="M6 22v8c0 4 8 7 18 7s18-3 18-7v-8z" />
      <ellipse cx="24" cy="21" rx="18" ry="7" />
      <ellipse fill={KNOCK} cx="24" cy="21" rx="12" ry="3.4" />
    </>
  ),
  assist: <path d="M4 30h24v-8l10 12-10 12v-8H4zM30 6a6 6 0 1 1 0 12 6 6 0 0 1 0-12z" />,
  hit: <path d="M6 10l18 8 18-8-6 16 6 16-18-8-18 8 6-16z" />,
  fight: <path d="M14 8a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM34 8a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM2 42v-8a12 10 0 0 1 22 0v8zM24 42v-8a12 10 0 0 1 22 0v8z" />,
  flag: <path d="M10 4h4v40h-4zM14 6h24l-6 8 6 8H14z" />,
  stat: <path d="M6 30h8v14H6zM20 18h8v26h-8zM34 6h8v38h-8z" />,
  ou: <path d="M4 22.6h40v3H4zM24 2l11 12h-7v6h-8v-6h-7zM24 46l11-12h-7v-6h-8v6h-7z" />,
  most: <path d="M6 40h36v4H6zM8 36l-2-24 11 9 7-15 7 15 11-9-2 24z" />,
  eyeoff: <path d="M24 12c10 0 17 6 21 12-1.8 2.7-4.2 5.4-7.3 7.5l4.3 4.3-2.8 2.8L6.8 6.2 9.6 3.4l6.2 6.2C18.3 12.6 21 12 24 12zM3 24c1.6-2.4 3.7-4.7 6.3-6.7l5.4 5.4A10 10 0 0 0 25.3 33.3l4.2 4.2c-1.7.4-3.5.5-5.5.5-10 0-17-6-21-12z" />,
  turns: <path d="M4 6h12v12H4zM18 18h12v12H18zM32 30h12v12H32zM10 20l2 0v8h6v3l5-4.5L18 22v3h-8z" />,
  // A punt: the ball's high arc from a foot, dotted down to where it lands (Make a game step 5's drive ends).
  punt: <path d="M4 40h12v4H4zM8 36l6-6 3 3-6 6zM16 28C20 10 34 6 40 14l-3 2c-5-6-15-3-18 12zM38 18a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM40 28a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM41 36a2 2 0 1 1 0 4 2 2 0 0 1 0-4z" />,
};

/** One of Make a game's pictograms, by name ("football", "puck"), in the current colour. */
export function Glyph({ name, className = "size-7" }: { name: string; className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} fill="currentColor" aria-hidden>
      {G[name] ?? G.stat}
    </svg>
  );
}
