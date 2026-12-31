import Icon from "@/components/visual/Icon";

/** The jobs we take off people, the same six as on LinkedIn. Don did not want the industries listed out (31 December 2026). */
const JOBS = [
  { icon: "report", name: "Quotes" },
  { icon: "routines", name: "Scheduling" },
  { icon: "pound", name: "Supplier invoices" },
  { icon: "phone", name: "Chasing payments" },
  { icon: "people", name: "Keeping people posted" },
  { icon: "projects", name: "Paperwork" },
];

export default function JobsOff() {
  return (
    <div className="jobs-off">
      <div className="mono">
        <b>The jobs we take off you</b>In small to medium, owner-run firms
      </div>
      <ul>
        {JOBS.map((j) => (
          <li key={j.name}>
            <Icon name={j.icon} size={30} />
            {j.name}
          </li>
        ))}
      </ul>
    </div>
  );
}
