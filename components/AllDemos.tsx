import "./all-demos.css";

/** On every live 3D demo, first in its header: back to the page where the demos are picked (gainwright/fieldhouse's gate). */
export default function AllDemos() {
  return (
    <a className="all-demos" href="https://demo.gainwright.ai/fieldhouse/gate?show=websites">
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <path d="M13 8H3m4.5-4.5L3 8l4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      All demos
    </a>
  );
}
