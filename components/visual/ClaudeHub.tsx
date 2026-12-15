/**
 * Claude set up once for the whole firm: the systems it reads on one side, the team that shares it on
 * the other. Data moves along the lines (CSS animation, still with reduced motion).
 */
const SYSTEMS = ["Email", "Files", "CRM", "Calendar", "Accounts"];
const TEAM = ["Owner", "Sales", "Ops", "Finance"];

export default function ClaudeHub() {
  const W = 560,
    H = 340,
    cx = W / 2,
    cy = H / 2;
  const sysY = (i: number) => 40 + i * ((H - 80) / (SYSTEMS.length - 1));
  const teamY = (i: number) => 64 + i * ((H - 128) / (TEAM.length - 1));
  return (
    <figure className="hub">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        role="img"
        aria-label="Claude in the middle, connected to email, files, CRM, calendar and accounts, and shared by the owner, sales, operations and finance"
      >
        <g className="hub-lines">
          {SYSTEMS.map((s, i) => (
            <path key={s} d={`M120 ${sysY(i)} C ${cx - 60} ${sysY(i)}, ${cx - 90} ${cy}, ${cx - 58} ${cy}`} />
          ))}
          {TEAM.map((t, i) => (
            <path key={t} d={`M${cx + 58} ${cy} C ${cx + 90} ${cy}, ${cx + 60} ${teamY(i)}, ${W - 120} ${teamY(i)}`} />
          ))}
        </g>
        {SYSTEMS.map((s, i) => (
          <g key={s} className="hub-node">
            <rect x="14" y={sysY(i) - 15} width="106" height="30" />
            <text x="67" y={sysY(i) + 4}>
              {s}
            </text>
          </g>
        ))}
        {TEAM.map((t, i) => (
          <g key={t} className="hub-node team">
            <circle cx={W - 104} cy={teamY(i)} r="14" />
            <text x={W - 78} y={teamY(i) + 4} textAnchor="start">
              {t}
            </text>
          </g>
        ))}
        <g className="hub-core">
          <rect x={cx - 58} y={cy - 46} width="116" height="92" />
          <text x={cx} y={cy - 4} className="big">
            Claude
          </text>
          <text x={cx} y={cy + 18}>
            set up once
          </text>
        </g>
      </svg>
      <figcaption className="mono">Company accounts · access by role · shared skills · clear rules on data</figcaption>
    </figure>
  );
}
