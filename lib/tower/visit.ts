import { HOMES, home } from "./homes";

/** Days nobody shows people round. */
const SHUT = new Set(["12-25", "12-26", "1-1"]);
/** The next few days you could come, from tomorrow. Not Sundays. */
export function days(from: Date, n: number) {
  const out: Date[] = [];
  for (let i = 1; out.length < n; i++) {
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i);
    if (d.getDay() && !SHUT.has(`${d.getMonth() + 1}-${d.getDate()}`)) out.push(d);
  }
  return out;
}
export const TIMES = ["10am", "11.30am", "2pm", "4pm"];
/** The nearest floor nobody has taken, going up when it is a tie. */
export function free(level: number) {
  for (let i = 0; i < HOMES; i++) for (const l of [level + i, level - i]) if (l >= 1 && l <= HOMES && !home(l).taken) return l;
  return level;
}
