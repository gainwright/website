// The four lead tools Claude can call over MCP. Each goes through lib/leads/store.ts, the same code the
// board's own API uses, so a lead added or changed here is saved exactly as one from the board would be.
// There is deliberately no delete: removing a lead stays on the board.
import { CHANNELS, checkEdits, create, get, LeadError, LIMITS, list, STATUSES, update, validId, type Lead } from "@/lib/leads/store";

type Args = Record<string, unknown>;
export type ToolResult = { content: { type: "text"; text: string }[]; structuredContent?: Record<string, unknown>; isError?: boolean };

/** A mistake in what the model sent. Its message says which argument and how to put it right. */
export class ToolInputError extends Error {}

const FIELDS = {
  company: { type: "string", maxLength: LIMITS.company, description: "Their company or organisation (\"Business\" on the board)." },
  relationship: {
    type: "string",
    maxLength: LIMITS.relationship,
    description: "How we know them, or who referred them (for example \"Met at the Xero meetup\" or \"Intro from Lee\"). This is the board's only field for where a lead came from.",
  },
  status: { type: "string", enum: [...STATUSES], description: "Where they are on the board. A new lead starts as \"To send\" unless told otherwise." },
  channel: { type: "string", enum: [...CHANNELS], description: "How we reach them. Empty for not yet known." },
  notes: { type: "string", maxLength: LIMITS.notes, description: "Free text about them. On add_lead, put any context the user gave here, such as what they do or why they are worth talking to." },
  dateSent: { type: "string", description: "The day we first sent them something, as YYYY-MM-DD. Empty to clear." },
  followUp: { type: "string", description: "The day to chase them next, as YYYY-MM-DD. Empty to clear." },
} as const;

const LEAD_OUT = "Each lead has: id, name, company, relationship, status, channel, notes, dateSent, followUp, createdAt, updatedAt.";

export const TOOLS = [
  {
    name: "list_leads",
    title: "List leads",
    description:
      "List the people on Don's Gainwright lead board, most recently changed first. Use this to answer questions about the pipeline (who is at which stage, who needs chasing), " +
      "and to find a lead's id before get_lead or update_lead. Before add_lead, search by name here so you don't add someone twice. " +
      `Filter by status and/or search text matched against name and company. Notes are shortened to 200 characters here; use get_lead for the full record. ${LEAD_OUT}`,
    inputSchema: {
      type: "object",
      properties: {
        status: { type: "string", enum: [...STATUSES], description: "Only leads at this stage." },
        search: { type: "string", maxLength: 120, description: "Text to look for in the name or company, ignoring case. Partial words match." },
        limit: { type: "integer", minimum: 1, maximum: 200, default: 50, description: "The most leads to return." },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "get_lead",
    title: "Get a lead",
    description: `Get one lead from the board by its id, with every field and the full notes. Find the id with list_leads first. ${LEAD_OUT}`,
    inputSchema: {
      type: "object",
      properties: { id: { type: "string", description: "The lead's id: 12 lower-case letters and digits, from list_leads." } },
      required: ["id"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "add_lead",
    title: "Add a lead",
    description:
      "Add a new person to Don's Gainwright lead board. Use this whenever Don mentions a new prospect, contact, referral or someone he means to approach, even in passing " +
      "(\"just met Sarah from Acme, add her\", \"new lead: Tom at Brightside\"). Only the name is required: add the lead with whatever else he gave and do not ask for more first. " +
      "Put any context he gave that has no field of its own (what they do, their sector, contact details, why they matter) in notes. " +
      "Search with list_leads first if the name might already be on the board. Returns the saved lead, including its new id.",
    inputSchema: {
      type: "object",
      properties: { name: { type: "string", minLength: 1, maxLength: LIMITS.name, description: "The person's name, as Don gave it." }, ...FIELDS },
      required: ["name"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
  {
    name: "update_lead",
    title: "Update a lead",
    description:
      "Change a lead already on the board: move it to another status, set a follow-up date, correct a field, or add a note. Use it when Don reports progress " +
      "(\"Sarah replied\", \"booked a call with Tom for Friday\", \"chase Ali next week\"). Send only the fields that change; the rest stay as they are. " +
      "To add to the notes without losing what is there, use note: it goes on the end, on a new line starting with today's date. Setting notes replaces all of them. " +
      "Find the id with list_leads first. Returns the saved lead.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "The lead's id, from list_leads." },
        name: { type: "string", minLength: 1, maxLength: LIMITS.name, description: "A corrected name." },
        ...FIELDS,
        note: { type: "string", maxLength: LIMITS.notes, description: "A note to add on the end of the existing notes, dated today." },
      },
      required: ["id"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
];

function only(args: Args, allowed: string[]) {
  const extra = Object.keys(args).filter((k) => !allowed.includes(k));
  if (extra.length) throw new ToolInputError(`${extra[0]}: not an argument of this tool. The arguments are: ${allowed.join(", ")}.`);
}
function edits(args: Args, skip: string[]): Args {
  const body: Args = {};
  for (const [k, v] of Object.entries(args)) if (!skip.includes(k)) body[k] = v;
  const problems = checkEdits(body);
  if (problems.length) throw new ToolInputError(problems.map((p) => p.message).join(" "));
  return body;
}
function leadId(args: Args): string {
  if (typeof args.id !== "string" || !args.id.trim()) throw new ToolInputError("id: required. Find it with list_leads.");
  const id = args.id.trim();
  if (!validId(id)) throw new ToolInputError(`id: "${args.id.trim().slice(0, 40)}" is not a lead id. Ids are 12 lower-case letters and digits; find it with list_leads.`);
  return id;
}
const noSuchLead = (id: string) => new ToolInputError(`id: no lead has the id "${id}". It may have been deleted on the board; search again with list_leads.`);

const ok = (summary: string, data: Record<string, unknown>): ToolResult => ({
  content: [{ type: "text", text: `${summary}\n${JSON.stringify(data, null, 1)}` }],
  structuredContent: data,
});

async function listLeads(args: Args): Promise<ToolResult> {
  only(args, ["status", "search", "limit"]);
  if (args.status !== undefined && !(STATUSES as readonly unknown[]).includes(args.status)) throw new ToolInputError(`status: must be one of: ${STATUSES.map((s) => `"${s}"`).join(", ")}.`);
  if (args.search !== undefined && typeof args.search !== "string") throw new ToolInputError("search: must be text.");
  const limit = args.limit === undefined ? 50 : args.limit;
  if (typeof limit !== "number" || !Number.isInteger(limit) || limit < 1 || limit > 200) throw new ToolInputError("limit: must be a whole number from 1 to 200.");
  const needle = typeof args.search === "string" ? args.search.trim().toLowerCase() : "";
  const found = (await list())
    .filter((l) => !args.status || l.status === args.status)
    .filter((l) => !needle || l.name.toLowerCase().includes(needle) || l.company.toLowerCase().includes(needle))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const leads = found.slice(0, limit).map((l) => ({ ...l, notes: l.notes.length > 200 ? `${l.notes.slice(0, 199)}…` : l.notes }));
  const what = [args.status && `status "${args.status}"`, needle && `matching "${needle}"`].filter(Boolean).join(", ");
  const summary = found.length ? `${found.length} lead${found.length === 1 ? "" : "s"}${what ? ` (${what})` : ""}${found.length > limit ? `, showing the first ${limit}` : ""}.` : `No leads${what ? ` (${what})` : ""}.`;
  return ok(summary, { total: found.length, leads });
}

async function getLead(args: Args): Promise<ToolResult> {
  only(args, ["id"]);
  const id = leadId(args);
  const lead = await get(id);
  if (!lead) throw noSuchLead(id);
  return ok(`${lead.name} (${lead.status}).`, { lead });
}

async function addLead(args: Args): Promise<ToolResult> {
  if (typeof args.name !== "string" || !args.name.trim()) throw new ToolInputError("name: required. Give the person's name; everything else is optional.");
  const body = edits(args, []);
  const lead = await create(body);
  if (!lead) throw new ToolInputError("The board is full (2,000 leads). Remove some on the board first.");
  return ok(`Added ${lead.name} as "${lead.status}". Id ${lead.id}.`, { lead });
}

async function updateLead(args: Args): Promise<ToolResult> {
  const id = leadId(args);
  if (args.note !== undefined && typeof args.note !== "string") throw new ToolInputError("note: must be text.");
  const note = typeof args.note === "string" ? args.note : "";
  const body = edits(args, ["id", "note"]);
  if (!Object.keys(body).length && !note.trim()) throw new ToolInputError("Nothing to change: send at least one field to change, or a note.");
  let lead: Lead | null;
  try {
    lead = await update(id, body, note);
  } catch (e) {
    if (e instanceof LeadError) throw new ToolInputError(e.message);
    throw e;
  }
  if (!lead) throw noSuchLead(id);
  const changed = [...Object.keys(body), ...(note.trim() ? ["note added"] : [])].join(", ");
  return ok(`Updated ${lead.name}: ${changed}.`, { lead });
}

const HANDLERS: Record<string, (args: Args) => Promise<ToolResult>> = {
  list_leads: listLeads,
  get_lead: getLead,
  add_lead: addLead,
  update_lead: updateLead,
};

export const hasTool = (name: unknown): name is string => typeof name === "string" && Object.hasOwn(HANDLERS, name);

/**
 * Runs a tool. A mistake in the arguments comes back as a tool error the model can read and correct;
 * a failure on our side (the lead file cannot be read or saved) comes back as a plain tool error too,
 * without detail, and is logged.
 */
export async function callTool(name: string, args: unknown): Promise<ToolResult> {
  const fail = (text: string): ToolResult => ({ content: [{ type: "text", text }], isError: true });
  if (args !== undefined && (args === null || typeof args !== "object" || Array.isArray(args))) return fail("arguments: must be an object.");
  try {
    return await HANDLERS[name]((args as Args) || {});
  } catch (e) {
    if (e instanceof ToolInputError) return fail(e.message);
    console.error(`MCP tool ${name} failed`, e);
    return fail("The lead file could not be read or saved. Try again in a moment; if it keeps failing, tell Don.");
  }
}
