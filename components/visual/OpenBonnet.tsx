/**
 * A car with the bonnet propped open and a heart beating in the engine bay: the outside is the
 * paintwork a developer polishes, the bay is the business an engineer works on. The heart pulses
 * and data runs along the pipes (CSS animation, still with reduced motion).
 */
const PAINT = ["Website", "Logo", "App screens"];
const BAY = ["How a job moves", "Quotes", "Scheduling", "Invoicing", "Customer data", "The spreadsheets"];

export default function OpenBonnet() {
  return (
    <figure className="bonnet">
      <svg
        viewBox="0 0 520 250"
        width="100%"
        role="img"
        aria-label="A car with its bonnet propped open. The paintwork on the outside is labelled as what a developer polishes. In the engine bay a heart is beating, labelled as the heart of the business, which is what we work on."
      >
        <line className="bn-ground" x1="10" y1="238" x2="510" y2="238" />

        {/* body */}
        <path
          className="bn-body"
          d="M98 206 L42 206 Q30 206 30 194 L30 150 Q30 138 42 134 L92 84 Q96 80 104 80 L246 80 Q254 80 260 86 L318 134 L470 146 Q490 148 490 166 L490 194 Q490 206 478 206 L432 206 A32 32 0 0 0 368 206 L162 206 A32 32 0 0 0 98 206 Z"
        />
        <path className="bn-glass" d="M58 130 L100 90 L166 90 L166 130 Z" />
        <path className="bn-glass" d="M176 90 L244 90 L294 130 L176 130 Z" />
        <line className="bn-trim" x1="34" y1="168" x2="486" y2="172" />

        {/* paintwork shine */}
        <g className="bn-shine">
          <path d="M120 150 l3 9 l9 3 l-9 3 l-3 9 l-3 -9 l-9 -3 l9 -3 Z" />
          <path d="M230 146 l2 6 l6 2 l-6 2 l-2 6 l-2 -6 l-6 -2 l6 -2 Z" />
          <path d="M80 176 l2 6 l6 2 l-6 2 l-2 6 l-2 -6 l-6 -2 l6 -2 Z" />
        </g>

        {/* engine bay */}
        <path className="bn-bay" d="M322 138 L468 149 L468 192 L322 192 Z" />
        <g className="bn-pipes">
          <path d="M352 166 C 366 166, 372 170, 384 170" />
          <path d="M440 166 C 426 166, 420 170, 408 170" />
          <path d="M396 186 L396 192" />
        </g>
        <rect className="bn-part" x="330" y="154" width="22" height="24" />
        <rect className="bn-part" x="440" y="154" width="22" height="24" />
        <g transform="translate(396 160)">
          <path className="bn-heart" d="M0 6 C0 -1 -9 -6 -13 0 C-17 6 -10 13 0 21 C10 13 17 6 13 0 C9 -6 0 -1 0 6 Z" />
        </g>

        {/* the bonnet, propped open */}
        <line className="bn-rod" x1="458" y1="150" x2="384" y2="70" />
        <path className="bn-lid" d="M318 134 L424 26 Q428 22 432 26 L436 30 L326 140 Z" />

        {/* wheels */}
        <g className="bn-wheel">
          <circle cx="130" cy="206" r="27" />
          <circle cx="130" cy="206" r="10" />
          <circle cx="400" cy="206" r="27" />
          <circle cx="400" cy="206" r="10" />
        </g>

        {/* callouts */}
        <g className="bn-call">
          <line x1="120" y1="148" x2="120" y2="30" />
          <text x="120" y="22">The paintwork</text>
        </g>
        <g className="bn-call ac">
          <line x1="396" y1="158" x2="300" y2="40" />
          <text x="300" y="32">The heart of it</text>
        </g>
      </svg>
      <figcaption className="bonnet-legend">
        <div>
          <div className="mono">What a developer polishes</div>
          <ul>
            {PAINT.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
        <div className="ac">
          <div className="mono">
            <b>Under the bonnet</b>What we work on
          </div>
          <ul>
            {BAY.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      </figcaption>
    </figure>
  );
}
