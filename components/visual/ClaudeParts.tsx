"use client";

import { useState } from "react";
import Icon from "@/components/visual/Icon";

/** The parts of Claude we set up, as chips: pick one and a line says what it is for. */
const GROUPS = [
  {
    label: "For the team",
    parts: [
      { name: "Projects", icon: "projects", text: "A shared space for each team or client, with the files and instructions Claude needs already in it." },
      { name: "Skills", icon: "skills", text: "Your way of doing a job, written down once, so Claude does it the same way for everyone." },
      { name: "Plugins", icon: "plugins", text: "Skills and connections bundled up, so a new starter gets the lot in one go." },
      { name: "Connectors", icon: "connectors", text: "Claude linked to your email, files, calendar and CRM, so it works from the real thing." },
      { name: "Routines", icon: "routines", text: "Jobs Claude runs on a schedule, like a Monday summary of what's overdue." },
      { name: "Artifacts", icon: "artifacts", text: "Pages and small tools Claude builds that the team can open and share." },
      { name: "Cloud and mobile", icon: "phone", text: "Claude run from a browser or your phone. We teach you how, so you don't need your laptop to get work done." },
    ],
  },
  {
    label: "For the build",
    parts: [
      { name: "Claude Code", icon: "code", text: "Claude working in the code itself. It's how we build your software." },
      { name: "GitHub", icon: "branch", text: "Where that code lives, with every change reviewed and tracked." },
    ],
  },
];
const ALL = GROUPS.flatMap((g) => g.parts);

export default function ClaudeParts() {
  const [name, setName] = useState(ALL[0].name);
  const now = ALL.find((p) => p.name === name) ?? ALL[0];
  return (
    <div className="parts">
      <div className="parts-grid">
        {GROUPS.map((g) => (
          <div key={g.label} className="parts-group" style={{ ["--n" as string]: g.parts.length }}>
            <span className="mono">{g.label}</span>
            <div className="parts-tiles" role="group" aria-label={g.label}>
              {g.parts.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  aria-pressed={p.name === name}
                  onClick={() => setName(p.name)}
                  onMouseEnter={() => setName(p.name)}
                  onFocus={() => setName(p.name)}
                >
                  <Icon name={p.icon} size={24} />
                  <span>{p.name}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <p className="parts-note" aria-live="polite">
        <b>{now.name}.</b> {now.text}
      </p>
    </div>
  );
}
