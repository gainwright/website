/** An example page from a Gain Audit report: the jobs that eat the week, longest first. Made-up figures. */
const ROWS: [string, number][] = [
  ["Chasing invoices", 6],
  ["Re-keying orders", 5],
  ["Writing quotes", 4],
  ["Month-end pack", 3],
  ["Booking jobs in", 2],
];

export default function HoursReport() {
  const max = ROWS[0][1];
  return (
    <figure className="report-mock">
      <div className="rm-head">
        <span className="mono">
          <b>Gain Audit</b>Where the hours go
        </span>
        <span className="mono">Example page</span>
      </div>
      <ul>
        {ROWS.map(([job, hrs], i) => (
          <li
            key={job}
            style={{
              ["--w" as string]: `${(hrs / max) * 100}%`,
              ["--i" as string]: i,
            }}
          >
            <span className="rm-job">{job}</span>
            <span className="rm-bar">
              <i />
            </span>
            <span className="rm-hrs">{hrs} hrs/wk</span>
          </li>
        ))}
      </ul>
      <div className="rm-foot">
        <span>20 hrs a week</span>
        <b>£48,000 a year at £50 an hour</b>
      </div>
    </figure>
  );
}
