"use client";

import type { Ref } from "react";
import { BOX, INK, LINES, REST, ROOMS } from "@/lib/tower/drawing";

/** One floor from above, with a mark for where you are. Tap a room to walk there. */
export default function FloorPlan({ here, names, you, onRoom }: { here?: string; names: boolean; you: Ref<SVGGElement>; onRoom?: (name: string) => void }) {
  return (
    <svg className="tw-plan" viewBox={BOX.join(" ")} aria-hidden="true">
      <defs>
        <pattern id="tw-rest" width="0.9" height="0.9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M0 0V.9" stroke="#ffffff2e" strokeWidth=".09" />
        </pattern>
      </defs>
      {LINES.slice(0, 2).map((l, i) => (
        <Line key={i} {...l} />
      ))}
      {ROOMS.map((r) => (
        <path key={r.name} className="tw-room" d={r.shape} fill={r.name === here ? "#ffc98833" : "#0000"} data-room={r.name} onClick={onRoom && (() => onRoom(r.name))} />
      ))}
      <g pointerEvents="none">
        {LINES.slice(2).map((l, i) => (
          <Line key={i} {...l} />
        ))}
        {names && (
          <g fill="#fff" fontSize=".78" textAnchor="middle">
            {ROOMS.map((r) => (
              <text key={r.name} x={r.label[0]} y={-r.label[1]} fontWeight={600}>
                {r.name}
              </text>
            ))}
            {REST.words.map((w, i) => (
              <text key={w} x={REST.at[0]} y={-REST.at[1] + i} fill="#d3dae6">
                {w}
              </text>
            ))}
          </g>
        )}
        <g ref={you} visibility="hidden">
          <path d="M0 0-1.5-2.9A3.3 3.3 0 0 1 1.5-2.9Z" fill="#ffc988" fillOpacity=".55" />
          <circle r=".62" fill="#ffc988" stroke="#141c2a" strokeWidth=".18" />
        </g>
      </g>
    </svg>
  );
}
function Line({ kind, d }: (typeof LINES)[number]) {
  const k = INK[kind];
  return <path d={d} fill={k.fill} stroke={k.stroke} strokeWidth={k.width} strokeLinejoin="round" />;
}
