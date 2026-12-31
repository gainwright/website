import Icon from "@/components/visual/Icon";

/** The firms Gainwright is for, as Don listed them on 31 December 2026. */
const FIRMS = [
  { icon: "kitchen", name: "Kitchens" },
  { icon: "loft", name: "Lofts" },
  { icon: "glazing", name: "Glazing" },
  { icon: "facade", name: "Facades" },
  { icon: "trades", name: "The trades" },
  { icon: "eco", name: "Eco and energy" },
  { icon: "people", name: "Recruitment" },
  { icon: "shop", name: "Other small firms" },
];

export default function WhoFor() {
  return (
    <div className="who">
      <div className="mono">
        <b>Who it&apos;s for</b>Building and home firms, and recruiters
      </div>
      <ul>
        {FIRMS.map((f) => (
          <li key={f.name}>
            <Icon name={f.icon} size={30} />
            {f.name}
          </li>
        ))}
      </ul>
    </div>
  );
}
