"use client";

import { useState } from "react";

/** The parts of Claude we set up, as chips: pick one and a line says what it is for. */
const GROUPS = [
  {
    label: "For the team",
    parts: [
      { name: "Projects", text: "A shared space for each team or client, with the files and instructions Claude needs already in it." },
      { name: "Skills", text: "Your way of doing a job, written down once, so Claude does it the same way for everyone." },
      { name: "Plugins", text: "Skills and connections bundled up, so a new starter gets the lot in one go." },
      { name: "Connectors", text: "Claude linked to your email, files, calendar and CRM, so it works from the real thing." },
      { name: "Routines", text: "Jobs Claude runs on a schedule, like a Monday summary of what's overdue." },
      { name: "Artifacts", text: "Pages and small tools Claude builds that the team can open and share." },
    ],
  },
  {
    label: "For the build",
    parts: [
      { name: "Claude Code", text: "Claude working in the code itself. It's how we build your software." },
      { name: "GitHub", text: "Where that code lives, with every change reviewed and tracked." },
    ],
  },
];
const ALL = GROUPS.flatMap((g) => g.parts);

export default function ClaudeParts() {
  const [name, setName] = useState(ALL[0].name);
  const now = ALL.find((p) => p.name === name) ?? ALL[0];
  return (
    <div className="parts">
      {GROUPS.map((g) => (
        <div key={g.label} className="parts-row">
          <span className="mono">{g.label}</span>
          <div className="parts-chips" role="group" aria-label={g.label}>
            {g.parts.map((p) => (
              <button
                key={p.name}
                type="button"
                aria-pressed={p.name === name}
                onClick={() => setName(p.name)}
                onMouseEnter={() => setName(p.name)}
                onFocus={() => setName(p.name)}
              >
                {p.name}
              </button>
            ))}
          </div>
        </div>
      ))}
      <p className="parts-note" aria-live="polite">
        <b>{now.name}.</b> {now.text}
      </p>
    </div>
  );
}
