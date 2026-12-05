import type { JSX, SVGAttributes } from "preact";

/** Icônes vectorielles minimalistes (aucun asset requis). */
type IconProps = { size?: number } & SVGAttributes<SVGSVGElement>;

function Svg({
  size = 28,
  children,
  ...rest
}: IconProps & { children: JSX.Element | JSX.Element[] }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  );
}

export const Icon = {
  units: (p: IconProps) => (
    <Svg {...p}>
      <path d="M14.5 17.5 3 6V3h3l11.5 11.5" />
      <path d="m13 19 6-6M16 16l4 4M19 21l2-2" />
    </Svg>
  ),
  turret: (p: IconProps) => (
    <Svg {...p}>
      <path d="M4 21h16M6 21V10h12v11M9 10V6h6v4M15 8h6" />
    </Svg>
  ),
  sell: (p: IconProps) => (
    <Svg {...p}>
      <circle cx="12" cy="12" r="9" />
      <path d="M15 9.5c-.5-1-1.6-1.5-3-1.5-1.7 0-3 .9-3 2s1.3 1.7 3 2 3 .9 3 2-1.3 2-3 2c-1.4 0-2.5-.5-3-1.5M12 6v2M12 16v2" />
    </Svg>
  ),
  slot: (p: IconProps) => (
    <Svg {...p}>
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <path d="M12 8v8M8 12h8" />
    </Svg>
  ),
  evolve: (p: IconProps) => (
    <Svg {...p}>
      <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />
    </Svg>
  ),
  special: (p: IconProps) => (
    <Svg {...p}>
      <path d="M13 2 4 14h7l-1 8 9-12h-7z" />
    </Svg>
  ),
  back: (p: IconProps) => (
    <Svg {...p}>
      <path d="M15 18 9 12l6-6" />
    </Svg>
  ),
  music: (p: IconProps) => (
    <Svg {...p}>
      <path d="M9 18V5l12-2v13" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="18" cy="16" r="3" />
    </Svg>
  ),
  sound: (p: IconProps) => (
    <Svg {...p}>
      <path d="M11 5 6 9H2v6h4l5 4z" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" />
    </Svg>
  ),
  mute: (p: IconProps) => (
    <Svg {...p}>
      <path d="M11 5 6 9H2v6h4l5 4z" />
      <path d="m22 9-6 6M16 9l6 6" />
    </Svg>
  ),
  coin: (p: IconProps) => (
    <Svg {...p}>
      <circle cx="12" cy="12" r="9" fill="#f2c14e" stroke="#a87b12" />
      <path d="M12 7v10M9.5 9.5h4a1.5 1.5 0 0 1 0 3h-3a1.5 1.5 0 0 0 0 3h4" stroke="#7a5608" />
    </Svg>
  ),
  flag: (p: IconProps) => (
    <Svg {...p}>
      <path d="M4 22V4M4 4h13l-2 4 2 4H4" />
    </Svg>
  ),
};

/** Glyphe de repli d'une unité par rôle (quand aucun portrait n'est fourni). */
export function RoleGlyph({ role, size = 30 }: { role: string; size?: number }) {
  const shapes: Record<string, JSX.Element> = {
    melee: <rect x="6" y="4" width="12" height="16" rx="1" />,
    ranged: <path d="M12 3 20 21H4z" />,
    heavy: <rect x="3" y="7" width="18" height="13" rx="4" />,
    elite: <path d="M3 20h18l-2-11-4 4-3-7-3 7-4-4z" />,
  };
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <g fill="currentColor" opacity="0.9">
        {shapes[role] ?? shapes.melee}
      </g>
    </svg>
  );
}
