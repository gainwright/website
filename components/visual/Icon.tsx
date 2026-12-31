/** Line icons drawn for the site, one stroke weight, in the current colour. */
const PATHS: Record<string, React.ReactNode> = {
  ear: (
    <>
      <path d="M8 9a6 6 0 1 1 12 0c0 3-2 4-3 5.5S16 18 14 19a3 3 0 0 1-4-1.5" />
      <path d="M11 9.5a3 3 0 0 1 6 0c0 1.5-1.5 2-1.5 3.5" />
    </>
  ),
  pound: (
    <>
      <path d="M17 7.5A3.5 3.5 0 0 0 10.5 9v4.5c0 2-1 3.5-2.5 4.5h10" />
      <path d="M8 13h7" />
    </>
  ),
  stop: (
    <>
      <circle cx="13" cy="13" r="8" />
      <path d="M9.5 9.5l7 7M16.5 9.5l-7 7" />
    </>
  ),
  measure: (
    <>
      <circle cx="11.5" cy="11.5" r="6" />
      <path d="M16 16l5 5" />
      <path d="M9 11.5h5M11.5 9v5" />
    </>
  ),
  site: (
    <>
      <path d="M4 21h18M6 21V10l7-5 7 5v11" />
      <path d="M10 21v-6h6v6" />
    </>
  ),
  test: (
    <>
      <rect x="5" y="5" width="16" height="16" />
      <path d="M9 13l3 3 5-6" />
    </>
  ),
  projects: <path d="M4 8h6l2 2.5h10V21H4z" />,
  skills: <path d="M13 4l2.2 6.3L21.5 12.5l-6.3 2.2L13 21l-2.2-6.3L4.5 12.5l6.3-2.2z" />,
  plugins: (
    <>
      <path d="M9.5 4v5M16.5 4v5" />
      <path d="M7 9h12v4a6 6 0 0 1-12 0z" />
      <path d="M13 19v3" />
    </>
  ),
  connectors: (
    <>
      <circle cx="7" cy="13" r="3" />
      <circle cx="19" cy="13" r="3" />
      <path d="M10 13h6" />
    </>
  ),
  routines: (
    <>
      <circle cx="13" cy="13" r="8" />
      <path d="M13 8.5V13l3 2" />
    </>
  ),
  artifacts: (
    <>
      <rect x="4" y="6" width="18" height="15" />
      <path d="M4 10.5h18M8 15h6" />
    </>
  ),
  phone: (
    <>
      <rect x="8" y="3.5" width="10" height="19" rx="1.5" />
      <path d="M11.5 19h3" />
    </>
  ),
  code: <path d="M5 8l5.5 5L5 18M13 19h8" />,
  branch: (
    <>
      <circle cx="8" cy="6" r="2" />
      <circle cx="8" cy="20" r="2" />
      <circle cx="18" cy="9" r="2" />
      <path d="M8 8v10M18 11c0 4.5-10 2-10 6.5" />
    </>
  ),
  key: (
    <>
      <circle cx="8.5" cy="13" r="4.5" />
      <path d="M13 13h9v4M18 13v3" />
    </>
  ),
  kitchen: (
    <>
      <path d="M5 4h16v18H5zM5 9h16M9 12.5h8v6H9z" />
      <path d="M9 6.5h.1M13 6.5h.1M17 6.5h.1" />
    </>
  ),
  loft: (
    <>
      <path d="M3 14l10-9 10 9M6 12v10h14V12" />
      <path d="M10.5 13h5v4h-5z" />
    </>
  ),
  glazing: <path d="M5 4h16v18H5zM13 4v18M5 13h16" />,
  facade: (
    <>
      <path d="M6 3h14v19H6z" />
      <path d="M6 8h14M6 13h14M6 18h14M13 3v5M10 8v5M16 8v5M13 13v5" />
    </>
  ),
  trades: (
    <>
      <path d="M5 5h12v5H5zM17 6.5h4" />
      <path d="M9.5 10h3v12h-3z" />
    </>
  ),
  eco: <path d="M6 20C4 11 10 5 21 5c0 11-6 16-13 13.5M5 22c2-5 5-8 9-10" />,
  people: (
    <>
      <circle cx="10" cy="9" r="4" />
      <path d="M3 21c0-4 3-6 7-6s7 2 7 6M17 5.5a4 4 0 0 1 0 7M19.5 15.5c2.2.8 3.5 2.7 3.5 5.5" />
    </>
  ),
  shop: <path d="M4 10l2-6h14l2 6zM6 10v12h14V10M10.5 22v-7h5v7" />,
  report: (
    <>
      <path d="M7 4h9l4 4v14H7z" />
      <path d="M10 17v-3M13 17v-6M16 17v-4" />
    </>
  ),
};

export default function Icon({ name, size = 26 }: { name: keyof typeof PATHS | string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 26 26"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="square"
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  );
}
