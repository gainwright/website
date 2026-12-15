// The leads board demo's state and the changes made to it, kept apart from the page so they can be
// tested. The board lives only in the visitor's browser; nothing is sent anywhere.
import { NOTES, OPEN_STAGES, SEED, STAGES, type Lead, type MeetingNote, type Owner, type Source, type Stage } from "./data";

export interface FeedItem {
  note: string;
  at: number;
  /** What the note changed on the board, in words. */
  effects: string[];
}

export interface Board {
  version: 1;
  leads: Lead[];
  /** Notes that have arrived, newest first. */
  feed: FeedItem[];
  /** Index in NOTES of the next call to come in. */
  nextNote: number;
}

const HOUR = 3_600_000;

export const stageLabel = (s: Stage) => STAGES.find((x) => x.id === s)?.label ?? s;

export function seedBoard(now: number): Board {
  return {
    version: 1,
    leads: SEED.map(({ ago, first, ...l }) => {
      const touched = now - ago * HOUR;
      return { ...l, touched, history: [{ at: touched, text: first }] };
    }),
    feed: [],
    nextNote: 0,
  };
}

const GBP = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 });

/** Whole pounds, UK style: £9,000, £16,500, £1,250,000. */
export function money(n: number): string {
  return GBP.format(Math.round(n));
}

/** A typed amount with thousands separators and no £, for the value inputs: "160000" → "160,000". */
export function groupDigits(raw: string): string {
  const n = Number(raw.replace(/[£,\s]/g, ""));
  return raw.trim() && Number.isFinite(n) && n >= 0 ? Math.round(n).toLocaleString("en-GB") : raw;
}

export function ago(at: number, now: number): string {
  const m = Math.max(0, Math.round((now - at) / 60_000));
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? "yesterday" : `${d} days ago`;
}

export function noteById(id: string): MeetingNote | undefined {
  return NOTES.find((n) => n.id === id);
}

export function applyNote(board: Board, note: MeetingNote, now: number): Board {
  const c = note.change;
  const effects: string[] = [];
  let leads = board.leads;
  let lead = leads.find((l) => l.id === c.lead);
  if (!lead) {
    if (!c.create) return { ...board, nextNote: board.nextNote + 1 };
    lead = { id: c.lead, ...c.create, stage: c.stage ?? "new", value: c.value ?? 0, next: c.next ?? "", touched: now, history: [] };
    leads = [...leads, lead];
    effects.push(`New lead: ${lead.company}`);
  } else {
    if (c.stage && c.stage !== lead.stage) effects.push(`Moved to ${stageLabel(c.stage)}`);
    if (c.value !== undefined && c.value !== lead.value) effects.push(`Value ${money(lead.value)} → ${money(c.value)}`);
  }
  if (c.next && c.next !== lead.next) effects.push(`Next step: ${c.next}`);
  const updated: Lead = {
    ...lead,
    stage: c.stage ?? lead.stage,
    value: c.value ?? lead.value,
    next: c.next ?? lead.next,
    touched: now,
    history: [...lead.history, { at: now, text: note.title, note: note.id }],
  };
  return {
    ...board,
    leads: leads.map((l) => (l.id === updated.id ? updated : l)),
    feed: [{ note: note.id, at: now, effects }, ...board.feed],
    nextNote: board.nextNote + 1,
  };
}

/** The next call, if there is one left. */
export function pendingNote(board: Board): MeetingNote | undefined {
  return NOTES[board.nextNote];
}

export function moveLead(board: Board, id: string, stage: Stage, now: number): Board {
  return update(board, id, now, (l) => (l.stage === stage ? null : { stage, text: `You moved it to ${stageLabel(stage)}` }));
}

export function editLead(board: Board, id: string, patch: { value?: number; next?: string }, now: number): Board {
  return update(board, id, now, (l) => {
    const said: string[] = [];
    if (patch.value !== undefined && patch.value !== l.value) said.push(`value to ${money(patch.value)}`);
    if (patch.next !== undefined && patch.next !== l.next) said.push(`next step to "${patch.next}"`);
    return said.length ? { ...patch, text: `You changed the ${said.join(" and the ")}` } : null;
  });
}

function update(board: Board, id: string, now: number, f: (l: Lead) => (Partial<Lead> & { text: string }) | null): Board {
  let changed = false;
  const leads = board.leads.map((l) => {
    if (l.id !== id) return l;
    const r = f(l);
    if (!r) return l;
    changed = true;
    const { text, ...patch } = r;
    return { ...l, ...patch, touched: now, history: [...l.history, { at: now, text }] };
  });
  return changed ? { ...board, leads } : board;
}

export interface NewLead {
  company: string;
  contact: string;
  value: number;
  stage: Stage;
  owner: Owner;
  source: Source;
}

export function addLead(board: Board, input: NewLead, now: number): Board {
  const id = `you-${now.toString(36)}-${board.leads.length}`;
  const lead: Lead = { id, ...input, role: "", next: "Book an intro call", touched: now, history: [{ at: now, text: "You added this lead" }] };
  return { ...board, leads: [...board.leads, lead] };
}

export function totals(board: Board) {
  const by = (s: Stage) => board.leads.filter((l) => l.stage === s);
  const open = board.leads.filter((l) => OPEN_STAGES.includes(l.stage));
  return {
    pipeline: open.reduce((t, l) => t + l.value, 0),
    openCount: open.length,
    won: by("won").reduce((t, l) => t + l.value, 0),
    wonCount: by("won").length,
    stage: Object.fromEntries(STAGES.map((s) => [s.id, { count: by(s.id).length, value: by(s.id).reduce((t, l) => t + l.value, 0) }])) as Record<
      Stage,
      { count: number; value: number }
    >,
  };
}

/** A board read back from storage, or null when it is missing or not one we wrote. */
export function parseBoard(raw: string | null): Board | null {
  if (!raw) return null;
  try {
    const b = JSON.parse(raw);
    if (b?.version !== 1 || !Array.isArray(b.leads) || !Array.isArray(b.feed) || typeof b.nextNote !== "number") return null;
    return b as Board;
  } catch {
    return null;
  }
}
