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
