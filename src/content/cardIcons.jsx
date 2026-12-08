// A small, curated set of line icons for the "specialties" cards on the home
// page (src/about/About.jsx). They share one style — thin stroke, round joins,
// currentColor so they inherit the card's orange — so any mix reads as a family.
//
// The admin panel offers these same keys as an icon picker, so this is the
// single source of truth: add an icon here and it becomes selectable there too.
// Keep each icon simple and recognisable at ~20px.

const base = {
  width: 20,
  height: 20,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.7,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": "true",
};

// key -> { label (shown in the panel picker), Svg (the glyph) }
export const CARD_ICONS = {
  gamepad: {
    label: "Gamepad",
    Svg: () => (
      <svg {...base}>
        <path d="M8 9h8a5 5 0 0 1 4.95 4.2l.65 4a2.3 2.3 0 0 1-4.2 1.55l-1.1-1.75a2 2 0 0 0-1.7-.95H9.4a2 2 0 0 0-1.7.95l-1.1 1.75A2.3 2.3 0 0 1 2.4 17.2l.65-4A5 5 0 0 1 8 9Z" />
        <path d="M7.5 12.5v2.4 M6.3 13.7h2.4" />
        <circle cx="15.6" cy="12.9" r=".95" fill="currentColor" stroke="none" />
        <circle cx="17.3" cy="14.4" r=".95" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  cube: {
    label: "Mesh cube",
    Svg: () => (
      <svg {...base}>
        <path d="M12 2.5 20.5 7.25V16.75L12 21.5 3.5 16.75V7.25Z" />
        <path d="M12 12V2.5 M12 12 20.5 7.25 M12 12 3.5 7.25" />
        <circle cx="20.5" cy="7.25" r="1.35" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  bones: {
    label: "Armature",
    Svg: () => (
      <svg {...base}>
        <path d="M8.4 13.6 15.6 6.4" />
        <circle cx="6.6" cy="15.4" r="2.1" />
        <circle cx="17.4" cy="4.6" r="2.1" />
        <path d="M14 18.5l4.5 1 1-4.5" />
      </svg>
    ),
  },
  bolt: {
    label: "Bolt",
    Svg: () => (
      <svg {...base}>
        <path d="M13 2.5 5.5 13.5H11l-1 8L18.5 9.5H12.5Z" />
      </svg>
    ),
  },
  film: {
    label: "Film strip",
    Svg: () => (
      <svg {...base}>
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <path d="M7.5 4v16 M16.5 4v16" />
        <path d="M3 8h4.5 M3 12h4.5 M3 16h4.5 M16.5 8H21 M16.5 12H21 M16.5 16H21" />
      </svg>
    ),
  },
  camera: {
    label: "Camera",
    Svg: () => (
      <svg {...base}>
        <path d="M3 8.5A1.5 1.5 0 0 1 4.5 7H7l1.3-2h7.4L17 7h2.5A1.5 1.5 0 0 1 21 8.5V18a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18Z" />
        <circle cx="12" cy="13" r="3.3" />
      </svg>
    ),
  },
  brush: {
    label: "Brush",
    Svg: () => (
      <svg {...base}>
        <path d="M10 14 17 7a2.1 2.1 0 0 1 3 3l-7 7" />
        <path d="M10 14c-1.7 0-3 1.3-3 3 0 .9-.6 1.6-1.6 1.9 1 1.2 2.8 1.8 4.3 1.2 1.6-.6 2.3-2.1 2.3-3.6 0-1.6-1-2.5-2-2.5Z" />
      </svg>
    ),
  },
  layers: {
    label: "Layers",
    Svg: () => (
      <svg {...base}>
        <path d="M12 3 21 8 12 13 3 8Z" />
        <path d="M3.5 12 12 16.5 20.5 12" />
        <path d="M3.5 15.5 12 20 20.5 15.5" />
      </svg>
    ),
  },
  nodes: {
    label: "Nodes",
    Svg: () => (
      <svg {...base}>
        <circle cx="6" cy="8.5" r="2.1" />
        <circle cx="18" cy="15.5" r="2.1" />
        <path d="M8.1 8.5H12a2 2 0 0 1 2 2v3" />
      </svg>
    ),
  },
  render: {
    label: "Render",
    Svg: () => (
      <svg {...base}>
        <rect x="3" y="4.5" width="18" height="15" rx="2" />
        <circle cx="8.5" cy="9.5" r="1.6" />
        <path d="M4.5 16.5 9.5 11.5l3 3 3.5-3.5 3.5 3.5" />
      </svg>
    ),
  },
  sparkles: {
    label: "Sparkles",
    Svg: () => (
      <svg {...base}>
        <path d="M11 4.5 12.6 9 17 10.5 12.6 12 11 16.5 9.4 12 5 10.5 9.4 9Z" />
        <path d="M18 4l.7 1.9 1.9.7-1.9.7L18 9.2l-.7-1.9-1.9-.7 1.9-.7Z" />
      </svg>
    ),
  },
  sculpt: {
    label: "Sculpt",
    Svg: () => (
      <svg {...base}>
        <path d="M12 3c-3.5 0-6 2.4-6 5.6 0 2 1 3.2 1 4.9 0 1.2-.8 1.9-.8 3.2 0 1.6 1.4 2.8 3 2.8 1.2 0 2-.7 2.8-.7s1.6.7 2.8.7c1.6 0 3-1.2 3-2.8 0-1.3-.8-2-.8-3.2 0-1.7 1-2.9 1-4.9C18 5.4 15.5 3 12 3Z" />
        <path d="M9.5 10.5h.01 M14.5 10.5h.01" />
      </svg>
    ),
  },
};

export const CARD_ICON_KEYS = Object.keys(CARD_ICONS);

// Renders an icon by key, falling back to the mesh cube if a key is unknown
// (e.g. a panel config that references an icon that was later renamed).
export function CardIcon({ name }) {
  const entry = CARD_ICONS[name] || CARD_ICONS.cube;
  const Glyph = entry.Svg;
  return <Glyph />;
}
