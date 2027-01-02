// The tools Claude can call over MCP: seven for the CRM, six for proposals and three for showcase pages. The lead tools go
// through lib/leads/store.ts, the same code the board's own API uses, so a lead added or changed here is
// saved exactly as one from the board would be. The proposal tools save through lib/prepitch/store.ts,
// as the editor does. Nothing here emails anyone, and a lead cannot be deleted: that and sending are
// done by Don, on the board and in the editor. A proposal can be deleted only before it is sent. Claude can put a cover
// film or Don's video on a proposal when asked, with a short-lived upload ticket (lib/prepitch/ticket.ts).
import { setup as calendarSetup } from "@/lib/crm/google";
import { clearVisits, visitsTo } from "@/lib/showcase/visits";
import { AssetError, keepLogos } from "@/lib/showcase/assets";
import { NEAR, type Near, ConversationError, KINDS as TALK_KINDS, LIMITS as TALK_LIMITS, listAll, listFor, log, profile, remove as removeConversation, standings, suggest } from "@/lib/crm/conversations";
import { passwordSet } from "@/lib/crm/access";
import { errorLabel } from "@/lib/db/client";
import { byEmail, CHANNELS, checkEdits, CLIENT_STAGES, create, get, LeadError, LIMITS, list, MAX_EMAILS, PARTNER_STAGES, STATUSES, update, validId, type Lead } from "@/lib/leads/store";
import { applyEdits, blank, checkProposal, list as listPages, load as loadPage, proposalId, remove as removePage, save as savePage, validId as validPageId, type Rec } from "@/lib/prepitch/store";
import { isProposal, urlFor } from "@/lib/prepitch/page";
import { ADMIN_HOST } from "./config";
import { ticket, TICKET_TTL } from "@/lib/prepitch/ticket";
import { checkShowcase, KINDS, list as listShows, load as loadShow, save as saveShow, type Showcase } from "@/lib/showcase/store";
import { showUrl } from "@/lib/showcase/page";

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
  status: { type: "string", enum: [...STATUSES, ""], description: "Where they are on the sales board. A new lead starts as \"To send\" unless told otherwise. Empty for someone who is not a sale, such as a partner or a contact at a client. Moving someone to \"Client\" also puts them on the client board." },
  clientStage: { type: "string", enum: [...CLIENT_STAGES, ""], description: "Where their work is on the client board. Empty for not on it." },
  partnerStage: { type: "string", enum: [...PARTNER_STAGES, ""], description: "Where they are on the board of partners and people who make introductions. Empty for not on it." },
  emails: { type: "array", maxItems: MAX_EMAILS, items: { type: "string", maxLength: 254 }, description: "Their email addresses. Conversations are matched to them by these, so add one whenever it is known. Replaces the whole list." },
  phone: { type: "string", maxLength: LIMITS.phone, description: "Their phone number." },
  linkedin: { type: "string", maxLength: LIMITS.linkedin, description: "Their LinkedIn address, starting https://." },
  channel: { type: "string", enum: [...CHANNELS], description: "How we reach them. Empty for not yet known." },
  notes: { type: "string", maxLength: LIMITS.notes, description: "Free text about them. On add_lead, put any context the user gave here, such as what they do or why they are worth talking to." },
  dateSent: { type: "string", description: "The day we first sent them something, as YYYY-MM-DD. Empty to clear." },
  followUp: { type: "string", description: "The day to chase them next, as YYYY-MM-DD. Empty to clear." },
} as const;

const LEAD_OUT = "Each lead has: id, name, company, relationship, status, clientStage, partnerStage, emails, phone, linkedin, channel, notes, dateSent, followUp, createdAt, updatedAt.";

const str = (max: number, description: string) => ({ type: "string", maxLength: max, description });
const PROPOSAL_SCHEMA = {
  type: "object",
  description:
    "The words of the proposal. Plain text only: no markdown, no HTML. Write to the person as \"you\", and for Gainwright as \"we\" (Don is \"Don\"). " +
    "British English, short plain sentences, no em dashes. Put in only what was actually said or agreed on the call; never invent a price, a date or a promise.",
  properties: {
    callOn: str(10, "The day of the call this follows, as YYYY-MM-DD. Empty if unknown."),
    heard: {
      type: "array", minItems: 1, maxItems: 6,
      description: "\"What you told us\": the facts about them and their business that the proposal answers, each a short label and one line in words close to their own.",
      items: { type: "object", properties: { k: str(24, "Label, two or three words, for example \"The business\" or \"Where the time goes\"."), v: str(170, "One line.") }, required: ["k", "v"], additionalProperties: false },
    },
    aims: { type: "array", minItems: 1, maxItems: 3, description: "What the work is for, in their terms: one to three sentences, each an outcome they asked for.", items: str(200, "One sentence.") },
    offer: {
      type: "object",
      description: "What was agreed. The slide's heading reads \"<name>. <line>\".",
      properties: {
        name: str(40, "What it is, without a full stop, for example \"One day\" or \"The Gain Audit\"."),
        line: str(60, "The second half of the heading, with its full stop, for example \"Claude, set up around you.\""),
        how: str(260, "One or two sentences on how it is delivered."),
        when: str(80, "When it happens, as agreed, for example \"January 2027. Don sends dates and you pick one.\""),
        parts: {
          type: "array", minItems: 1, maxItems: 3, description: "The work in up to three parts, in order.",
          items: { type: "object", properties: { title: str(40, "Three or four words."), body: str(260, "What happens in this part."), out: str(160, "What they leave it with. Follows the words \"You leave with:\".") }, required: ["title", "body"], additionalProperties: false },
        },
      },
      required: ["name", "parts"], additionalProperties: false,
    },
    price: {
      type: "object",
      properties: {
        amount: str(16, "The agreed price as said on the call, for example \"£1,000\"."),
        was: str(16, "The usual price, if a lower one was agreed. Shown struck through. Empty otherwise."),
        unit: str(60, "What the price buys, for example \"for the day\"."),
        inReturn: { type: "array", maxItems: 4, description: "What they agreed to give in return for a reduced price (a testimonial, introductions). Empty if nothing.", items: str(160, "One sentence.") },
        note: str(240, "Anything else agreed about the price. Do not state VAT or payment terms unless they were agreed."),
        guarantee: str(200, "The guarantee, if Don offers one, for example \"If you are not satisfied with the day, you get your money back.\" Empty unless Don said to include it."),
      },
      required: ["amount"], additionalProperties: false,
    },
    later: {
      type: "array", maxItems: 4,
      description: "Things discussed that could follow but were not agreed. The slide says plainly that none of it is agreed. Empty to leave the slide out.",
      items: { type: "object", properties: { title: str(60, "What it is."), body: str(220, "One or two sentences, with a figure only if one was said on the call."), tag: str(50, "A few words on when it applies, for example \"If the contract lands\".") }, required: ["title", "body"], additionalProperties: false },
    },
    next: {
      type: "array", minItems: 1, maxItems: 4, description: "What happens next, in order.",
      items: { type: "object", properties: { who: str(24, "Who does it: \"Don\", \"You\" or \"Together\"."), text: str(180, "What they do.") }, required: ["who", "text"], additionalProperties: false },
    },
    bookUrl: str(300, "The https:// link where they pick their date, usually a Calendly event Don has set up for this work. With it, the last slide's main button is \"Pick your date\". Empty if Don has not given one: never guess a link."),
    ways: {
      type: "array", maxItems: 3,
      description: "Only when they can take the same work in more than one way, at the same price, for example one full day or two half days. Two or three, or leave it out. Each is a card on its own slide.",
      items: { type: "object", properties: { name: str(40, "The way, for example \"One full day\"."), body: str(260, "What it is like and who it suits, in two or three sentences."), cta: str(30, "The words on its booking button, for example \"Book the full day\"."), bookUrl: str(300, "The https:// booking link for this way, from Don. Empty if there is none.") }, required: ["name", "body"], additionalProperties: false },
    },
  },
  required: ["heard", "aims", "offer", "price", "next"],
  additionalProperties: false,
} as const;
const WHO = {
  name: str(120, "Their full name."),
  first: str(60, "Their first name, as used on the page. Taken from name if left out."),
  email: str(254, "Their email address. Don's Send button emails the proposal here. Empty if not known."),
  company: str(120, "Their business, as they call it now."),
} as const;
const PROPOSAL_OUT = "Returns the proposal's id, the address to send (url), and the editor address where Don checks it, adds his video and presses Send.";

export const TOOLS = [
  {
    name: "list_leads",
    title: "List leads",
    description:
      "List the people on Don's Gainwright lead board, most recently changed first. Use this to answer questions about the pipeline (who is at which stage, who needs chasing), " +
      "and to find a lead's id before get_lead or update_lead. Before add_lead, search by name here so you don't add someone twice. " +
      `Filter by status and/or search text matched against name and company. Notes are shortened to 200 characters here; use get_lead for the full record. \`talk\` says when we last spoke, what is booked next, and whether they are waiting on a reply. \`calendarConnected\` true means the CRM reads Don's calendar itself: do not log booked calls, or take off ones that are there. ${LEAD_OUT}`,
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
    description: `Get one lead by its id, with every field, the full notes, and what has been said with them (the latest 40 conversations, newest first). Find the id with list_leads first. ${LEAD_OUT}`,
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
  {
    name: "log_conversations",
    title: "Log conversations",
    description:
      "Keep a record of emails, calls and messages with people in the CRM, up to 50 at a time. Use it when Don pastes a WhatsApp or LinkedIn message, tells you about a call, or when going through his email and call notes. " +
      "Give each one a lead's id, or the email address of the other person and it is matched for you. Any whose person is not in the CRM come back as unmatched and are not saved. " +
      "Write a summary of what matters, not the whole message. With a source, logging the same thing again updates the entry, so going over the same days twice is safe. All are saved, or, if one is wrong, none.",
    inputSchema: {
      type: "object",
      properties: {
        entries: {
          type: "array", minItems: 1, maxItems: 50,
          items: {
            type: "object",
            properties: {
              id: { type: "string", description: "The lead's id. Leave out to match by email." },
              email: { type: "string", maxLength: 254, description: "The other person's email address, to match them by." },
              at: { type: "string", description: "When it happened, with its zone: 2026-12-14T10:00:00Z. A date alone if the time is not known. A time in the future is a call that is booked." },
              kind: { type: "string", enum: [...TALK_KINDS] },
              direction: { type: "string", enum: ["in", "out", ""], description: "\"in\" from them, \"out\" from Don, empty for a call or meeting." },
              title: { type: "string", maxLength: TALK_LIMITS.title, description: "A few words: the subject of the email, or what the call was." },
              summary: { type: "string", maxLength: TALK_LIMITS.summary, description: "What was said and agreed, and any next step, in a few plain sentences. Only what the original says." },
              link: { type: "string", maxLength: TALK_LIMITS.link, description: "The https:// address of the original." },
              source: { type: "string", maxLength: TALK_LIMITS.source, description: "The original's own id, with where it is from: gmail:<message id>, granola:<note id>, calendar:<event id>. When a booked call has happened, log its notes with the same source as the booking so it stays one entry." },
              needsReply: { type: "boolean", description: "True only if they asked something or are plainly waiting to hear from Don. A thank you or a newsletter is not." },
            },
            required: ["at", "kind"], additionalProperties: false,
          },
        },
      },
      required: ["entries"], additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "remove_conversation",
    title: "Remove a conversation",
    description: "Take one entry out of a lead's conversations: a booked call that was cancelled, or something logged by mistake. It cannot be undone. Find its id with get_lead.",
    inputSchema: { type: "object", properties: { id: { type: "string", description: "The conversation's id, from get_lead." } }, required: ["id"], additionalProperties: false },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "suggest_people",
    title: "Suggest people for the CRM",
    description: "Put forward people Don has spoken to, or who asked in public for help he gives, who are not in the CRM. They appear on his Today page to add or ignore; nobody is added by this. Someone already in the CRM, already suggested or once ignored is left out. Real people with a business reason only: no newsletters, no suppliers' automatic emails, no friends or family.",
    inputSchema: {
      type: "object",
      properties: {
        people: {
          type: "array", minItems: 1, maxItems: 50,
          items: {
            type: "object",
            properties: {
              name: { type: "string", minLength: 1, maxLength: TALK_LIMITS.name }, email: { type: "string", maxLength: 254 }, company: { type: "string", maxLength: TALK_LIMITS.company },
              why: { type: "string", maxLength: TALK_LIMITS.why, description: "One line: how they came up." },
              linkedin: { type: "string", maxLength: LIMITS.linkedin, description: "Their LinkedIn profile, starting https://. With a message and no link they then show under \"People to message\"." },
              link: { type: "string", maxLength: TALK_LIMITS.link, description: "The LinkedIn post where they asked for help, starting https://. They then show under \"Asking for help\"." },
              comment: { type: "string", maxLength: TALK_LIMITS.comment, description: "A comment for Don to post under it by hand." },
              message: { type: "string", maxLength: TALK_LIMITS.message, description: "A first message for Don to send by hand once connected." },
              near: { type: "string", enum: [...NEAR], description: "For heads of small firms Scout found: how Don is near them. Needs linkedin. They then show on the CRM's Scout page." },
              via: { type: "string", maxLength: TALK_LIMITS.via, description: "With near \"commented\": whose post they commented on." },
              role: { type: "string", maxLength: TALK_LIMITS.role, description: "Their job title." }, place: { type: "string", maxLength: TALK_LIMITS.place, description: "Town or city." },
              staff: { type: "integer", minimum: 1, description: "How many staff the firm has on LinkedIn. Leave out if not known." },
            },
            required: ["name"], additionalProperties: false,
          },
        },
      },
      required: ["people"], additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "list_proposals",
    title: "List proposals",
    description: "List the proposals written for prospects, newest first: who each is for, whether Don's video is on it and whether it has been sent. Use it to find a proposal's id, and before create_proposal to check one does not already exist for that person.",
    inputSchema: { type: "object", properties: { search: { type: "string", maxLength: 120, description: "Text to look for in the name or business, ignoring case." } }, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "get_proposal",
    title: "Get a proposal",
    description: `Get one proposal by its id, with all its words. Find the id with list_proposals. ${PROPOSAL_OUT}`,
    inputSchema: { type: "object", properties: { id: { type: "string", description: "The proposal's id, from list_proposals." } }, required: ["id"], additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "create_proposal",
    title: "Create a proposal",
    description:
      "Create the proposal page for someone Don has had a call with: a short deck at gainwright.ai/proposal/<id> that plays back what they said, what was agreed, the price and what happens next. " +
      "Use it when Don gives a call transcript or notes and asks for a proposal. It only saves the page: nothing is emailed. Don then opens the editor, adds his video and sends it himself. " +
      `Check with list_proposals first so the same person does not get two. ${PROPOSAL_OUT}`,
    inputSchema: { type: "object", properties: { ...WHO, proposal: PROPOSAL_SCHEMA }, required: ["name", "proposal"], additionalProperties: false },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
  {
    name: "update_proposal",
    title: "Update a proposal",
    description:
      "Change a proposal that already exists: who it is for, or its words. Send only what changes. `proposal` replaces all the words at once, so get_proposal first, change what Don asked for and send the whole thing back. " +
      `If it has already been sent, the person sees the change the next time they open their link; say so to Don. ${PROPOSAL_OUT}`,
    inputSchema: { type: "object", properties: { id: { type: "string", description: "The proposal's id, from list_proposals." }, ...WHO, proposal: PROPOSAL_SCHEMA }, required: ["id"], additionalProperties: false },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "delete_proposal",
    title: "Delete a proposal",
    description:
      "Delete a proposal that has not been sent, with its cover film and video, when Don asks for it to be removed: a duplicate, or one replaced by a newer one. It cannot be undone, and its address stops working at once. " +
      "A proposal that has been sent is refused, because the person has its link: Don removes that one himself in the editor. Check with list_proposals that it is the right one first.",
    inputSchema: { type: "object", properties: { id: { type: "string", description: "The proposal's id, from list_proposals." } }, required: ["id"], additionalProperties: false },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "start_proposal_upload",
    title: "Upload a film or video to a proposal",
    description:
      "Get an address to upload one file to a proposal, when Don asks Claude to put it on for him: the cover film (`cover`, the short silent MP4 behind the first slide) or Don's own video (`video`). " +
      "The file itself does not pass through this tool. It returns `upload`, an address that works for half an hour and only for that file on that proposal. " +
      "Send the file to it from where the file is, with POST and the raw bytes as the body, in parts of at most 5 MB: add `&offset=<bytes already sent>` to each part and `&done=1` to the last. " +
      "A cover film replaces the one that is there and shows at once. A video is converted after the last part, which takes a minute or two; get_proposal says when it is on. Nothing is emailed.",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string", description: "The proposal's id, from list_proposals." }, what: { type: "string", enum: ["cover", "video"], description: "Which file: the cover film or Don's video." } },
      required: ["id", "what"], additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "list_showcases",
    title: "List showcase pages",
    description: "List the showcase pages on the site: the stepped walkthroughs at gainwright.ai/show/<id> that show one client what AI could do for them. Gives each one's id, title, address, number of screens and when it last changed.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "get_showcase",
    title: "Get a showcase page",
    description: "Get one showcase page's whole content file by its id. Find the id with list_showcases. Use it before changing one: save_showcase replaces the whole file.",
    inputSchema: { type: "object", properties: { id: { type: "string", description: "The showcase's id, from list_showcases." } }, required: ["id"], additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "get_showcase_visits",
    title: "See who has opened a showcase page",
    description: "Who has opened one showcase page and what they did: when it was first opened and last seen, on a phone, tablet or computer, which screens each visitor reached, which demos they tried and which buttons they pressed on the last screen. A visitor is one browser on one network, so the same person on a phone and a laptop counts twice. Nothing a visitor typed is kept. Pass clear: true to wipe the record, for example after testing and before the address is sent to the client.",
    inputSchema: { type: "object", properties: { id: { type: "string", description: "The showcase's id, from list_showcases." }, clear: { type: "boolean", description: "Wipe the record of visits. Only when Don asks." } }, required: ["id"], additionalProperties: false },
    annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
  },
  {
    name: "save_showcase",
    title: "Save a showcase page",
    description:
      "Put up a showcase page, or replace one, when Don asks: the page at gainwright.ai/show/<id> shows the new content at once. It is saved whole or not at all; a mistake comes back naming the field. " +
      "To change one that exists, get_showcase first, change what Don asked for and send the whole file back. Nothing is emailed, and the address is not listed anywhere: Don sends it himself.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "The id, which is the end of the address: lower-case letters, digits and hyphens, 6 to 80 long, ending in random letters so it cannot be guessed, for example brightwater-k7pm2xqa." },
        showcase: {
          type: "object",
          description:
            `The content file: title, from, brand { name, paper, ink, accent } with colours as #rrggbb, and screens, a list of up to 14. Every screen has kind (one of ${KINDS.join(", ")}), title, and optionally eyebrow, body (paragraphs), logos [{ src, alt }] (up to 3; src is an https address of a PNG, JPEG or WebP, or a data: address of one; a copy is kept on the server and src comes back as /show/asset/...), theme { paper, ink, accent }, what, where and frame. ` +
            "By kind: cards has items [{ label, title, text, icon }] (icon one of scale, auto, moon, radar, megaphone, star, chat, home, people, doc) and optionally centre, which draws them as a wheel round that word; findings has items [{ where, now, better }]; scheme3d has homes and stages [{ label, title, text, sold }]; table3d has seats and stages [{ label, title, text }]; " +
            "boardroom has scenario, ask, material, fallback, and optionally panel (up to 5 role names, the chair first) and figures [{ value, label }] (up to 4 key numbers), both drawn; healthcheck has material, fallback, closing, questions [{ q, short, options, advice }] (short names the question on the chart); chat has site, greeting, material, starters, whatsapp (digits only, international), handover, fallback; outro has ctas [{ label, url }]. Plain text throughout: no markdown, no HTML.",
        },
      },
      required: ["id", "showcase"], additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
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
  const all = standings(await listAll());
  const talk = (id: string) => ({ last: all[id]?.last?.at ?? "", lastTitle: all[id]?.last?.title ?? "", next: all[id]?.next?.at ?? "", needsReply: !!all[id]?.waiting });
  const leads = found.slice(0, limit).map((l) => ({ ...l, talk: talk(l.id), notes: l.notes.length > 200 ? `${l.notes.slice(0, 199)}…` : l.notes }));
  const what = [args.status && `status "${args.status}"`, needle && `matching "${needle}"`].filter(Boolean).join(", ");
  const summary = found.length ? `${found.length} lead${found.length === 1 ? "" : "s"}${what ? ` (${what})` : ""}${found.length > limit ? `, showing the first ${limit}` : ""}.` : `No leads${what ? ` (${what})` : ""}.`;
  return ok(summary, { total: found.length, leads, calendarConnected: (await calendarSetup()).connected });
}

async function getLead(args: Args): Promise<ToolResult> {
  only(args, ["id"]);
  const id = leadId(args);
  const lead = await get(id);
  if (!lead) throw noSuchLead(id);
  const said = await listFor(id);
  return ok(`${lead.name} (${lead.status || lead.clientStage || lead.partnerStage || "on no board"}). ${said.length} conversation${said.length === 1 ? "" : "s"}.`, { lead, conversations: said.slice(0, 40) });
}

const rowsOf = (args: Args, key: string): Args[] => {
  only(args, [key]);
  const rows = args[key];
  if (!Array.isArray(rows) || !rows.length || rows.length > 50) throw new ToolInputError(`${key}: a list of 1 to 50.`);
  if (rows.some((r) => !r || typeof r !== "object" || Array.isArray(r))) throw new ToolInputError(`${key}: every one must be an object.`);
  return rows as Args[];
};

/** Nothing people wrote is kept until the CRM is locked: before that, whoever holds the editor key could choose the password. */
async function mustBeLocked() {
  if (!(await passwordSet())) throw new ToolInputError("Don has not chosen the CRM's password yet, so nothing was saved. Ask him to open admin.gainwright.ai and choose one, then try again.");
}

async function logConversations(args: Args): Promise<ToolResult> {
  await mustBeLocked();
  const leads = await list();
  const matched: { personId: string; body: Args }[] = [], unmatched: Args[] = [];
  // Once the CRM reads the calendar itself, a booking logged here too would show twice. A call that has happened is still logged.
  const readsCalendar = (await calendarSetup()).connected;
  let booked = 0;
  for (const [i, row] of rowsOf(args, "entries").entries()) {
    only(row, ["id", "email", "at", "kind", "direction", "title", "summary", "link", "source", "needsReply"]);
    const { id, email, ...body } = row;
    if (id === undefined && (typeof email !== "string" || !email.trim())) throw new ToolInputError(`entries[${i}]: give the lead's id or the other person's email.`);
    const lead = id !== undefined ? leads.find((l) => l.id === id) : byEmail(leads, email as string);
    if (!lead && id !== undefined) throw new ToolInputError(`entries[${i}].id: no lead has that id. Find it with list_leads.`);
    if (readsCalendar && typeof row.source === "string" && row.source.trim().startsWith("calendar:") && typeof row.at === "string" && Date.parse(row.at) > Date.now()) booked++;
    else if (lead) matched.push({ personId: lead.id, body });
    else unmatched.push({ email, title: row.title ?? "" });
  }
  let done: Awaited<ReturnType<typeof log>> = [];
  try {
    if (matched.length) done = await log(matched);
  } catch (e) {
    if (e instanceof ConversationError) throw new ToolInputError(`Nothing was saved. ${e.message}`);
    throw e;
  }
  const added = done.filter((d) => d.added).length;
  return ok(`Logged ${added} new, updated ${done.length - added}, ${unmatched.length} from people not in the CRM.${booked ? ` ${booked} booked in the calendar left out: the CRM reads the calendar itself.` : ""}`, {
    logged: done.map(({ entry, added: isNew }) => ({ id: entry.id, lead: entry.personId, title: entry.title, new: isNew })), unmatched,
  });
}

async function dropConversation(args: Args): Promise<ToolResult> {
  only(args, ["id"]);
  if (typeof args.id !== "string" || !(await removeConversation(args.id.trim()))) throw new ToolInputError("id: no conversation has that id. Find it with get_lead.");
  return ok("Removed.", { id: args.id, removed: true });
}

async function suggestPeople(args: Args): Promise<ToolResult> {
  await mustBeLocked();
  const leads = await list();
  const rows = rowsOf(args, "people").map((row, i) => {
    only(row, ["name", "email", "company", "why", "linkedin", "link", "comment", "message", "near", "via", "role", "place", "staff"]);
    const text = (key: "name" | "company" | "why" | "email" | "linkedin" | "link" | "comment" | "message" | "via" | "role" | "place", max: number, lines = false) => {
      const v = row[key] ?? "";
      if (typeof v !== "string" || v.trim().length > max) throw new ToolInputError(`people[${i}].${key}: must be text of at most ${max} characters.`);
      return lines ? v.replace(/\r\n?/g, "\n").trim() : v.replace(/\s+/g, " ").trim();
    };
    const p = { name: text("name", TALK_LIMITS.name), email: text("email", 254).toLowerCase(), company: text("company", TALK_LIMITS.company), why: text("why", TALK_LIMITS.why),
      linkedin: text("linkedin", LIMITS.linkedin), link: text("link", TALK_LIMITS.link), comment: text("comment", TALK_LIMITS.comment, true), message: text("message", TALK_LIMITS.message, true),
      via: text("via", TALK_LIMITS.via), role: text("role", TALK_LIMITS.role), place: text("place", TALK_LIMITS.place), near: row.near as Near | undefined, staff: row.staff as number | undefined };
    if (p.near !== undefined && !NEAR.includes(p.near)) throw new ToolInputError(`people[${i}].near: must be one of: ${NEAR.join(", ")}.`);
    if (p.near && !p.linkedin) throw new ToolInputError(`people[${i}].linkedin: needed with near.`);
    if (p.staff !== undefined && !(Number.isInteger(p.staff) && p.staff > 0)) throw new ToolInputError(`people[${i}].staff: must be a whole number above 0.`);
    if (!p.name) throw new ToolInputError(`people[${i}].name: required.`);
    if (p.email && checkEdits({ emails: [p.email] }).length) throw new ToolInputError(`people[${i}].email: not an email address.`);
    for (const key of ["linkedin", "link"] as const) if (p[key] && checkEdits({ linkedin: p[key].slice(0, LIMITS.linkedin) }).length) throw new ToolInputError(`people[${i}].${key}: must be an https://linkedin.com address.`);
    return p;
  });
  const strangers = rows.filter((p) => !(p.email && byEmail(leads, p.email)) && !leads.some((l) => l.name.toLowerCase() === p.name.toLowerCase() || (p.linkedin && l.linkedin && profile(l.linkedin) === profile(p.linkedin))));
  const fresh = await suggest(strangers);
  return ok(`${fresh.length} put forward, ${rows.length - fresh.length} already known.`, { suggested: fresh.map((s) => ({ name: s.name, email: s.email })) });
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

const WHO_KEYS = Object.keys(WHO);
const editorUrl = (id: string) => `https://${ADMIN_HOST}/proposals/admin?id=${id}`;
const proposalOut = (rec: Rec) => ({
  id: rec.id, url: urlFor(rec), editor: editorUrl(rec.id), name: rec.name, first: rec.first, email: rec.email, company: rec.company,
  video: rec.video === "ready", videoState: rec.video, coverFilm: rec.cover === "ready", sentAt: rec.sentAt, createdAt: rec.createdAt, updatedAt: rec.updatedAt,
});
const STEPS = "Next, Don opens the editor address, checks the words, adds his video and presses Send. Nothing has been emailed.";

/** The who-it-is-for arguments, checked: all text, none too long. */
function who(args: Args): Args {
  const body: Args = {};
  for (const k of WHO_KEYS) {
    if (args[k] === undefined) continue;
    const max = WHO[k as keyof typeof WHO].maxLength;
    if (typeof args[k] !== "string") throw new ToolInputError(`${k}: must be text.`);
    if ((args[k] as string).trim().length > max) throw new ToolInputError(`${k}: at most ${max} characters.`);
    body[k] = args[k];
  }
  if (typeof body.email === "string" && body.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim())) throw new ToolInputError("email: not an email address. Leave it out if it is not known.");
  return body;
}
function words(args: Args) {
  const checked = checkProposal(args.proposal);
  if ("problems" in checked) throw new ToolInputError(checked.problems.join(" "));
  return checked.proposal;
}
async function proposalById(args: Args): Promise<Rec> {
  if (typeof args.id !== "string" || !args.id.trim()) throw new ToolInputError("id: required. Find it with list_proposals.");
  const id = args.id.trim();
  const rec = validPageId(id) ? await loadPage(id) : null;
  if (!rec || !isProposal(rec)) throw new ToolInputError(`id: no proposal has the id "${id.slice(0, 80)}". Find it with list_proposals.`);
  return rec;
}

async function listProposals(args: Args): Promise<ToolResult> {
  only(args, ["search"]);
  if (args.search !== undefined && typeof args.search !== "string") throw new ToolInputError("search: must be text.");
  const needle = typeof args.search === "string" ? args.search.trim().toLowerCase() : "";
  const found = (await listPages()).filter(isProposal).filter((r) => !needle || r.name.toLowerCase().includes(needle) || r.company.toLowerCase().includes(needle));
  return ok(found.length ? `${found.length} proposal${found.length === 1 ? "" : "s"}.` : "No proposals.", { total: found.length, proposals: found.map(proposalOut) });
}

async function getProposal(args: Args): Promise<ToolResult> {
  only(args, ["id"]);
  const rec = await proposalById(args);
  return ok(`The proposal for ${rec.name}${rec.sentAt ? ", sent" : ", not sent yet"}.`, { ...proposalOut(rec), proposal: rec.proposal });
}

async function createProposal(args: Args): Promise<ToolResult> {
  only(args, [...WHO_KEYS, "proposal"]);
  if (typeof args.name !== "string" || !args.name.trim()) throw new ToolInputError("name: required. Give the person's full name.");
  const body = who(args);
  const proposal = words(args);
  const rec = applyEdits(blank(await proposalId(typeof body.company === "string" ? body.company : "", proposal.callOn)), body);
  if (!rec.first) rec.first = rec.name.split(" ")[0];
  rec.kind = "proposal";
  rec.proposal = proposal;
  await savePage(rec);
  return ok(`Saved the proposal for ${rec.name}. ${STEPS}`, { ...proposalOut(rec), proposal: rec.proposal });
}

async function updateProposal(args: Args): Promise<ToolResult> {
  only(args, ["id", ...WHO_KEYS, "proposal"]);
  const rec = await proposalById(args);
  const body = who(args);
  if (body.name !== undefined && !(body.name as string).trim()) throw new ToolInputError("name: cannot be empty.");
  if (!Object.keys(body).length && args.proposal === undefined) throw new ToolInputError("Nothing to change: send at least one field, or proposal.");
  if (args.proposal !== undefined) rec.proposal = words(args);
  await savePage(applyEdits(rec, body));
  return ok(`Updated the proposal for ${rec.name}.${rec.sentAt ? " It has already been sent, so they see the change the next time they open their link." : ` ${STEPS}`}`, { ...proposalOut(rec), proposal: rec.proposal });
}

async function deleteProposal(args: Args): Promise<ToolResult> {
  only(args, ["id"]);
  const rec = await proposalById(args);
  if (rec.sentAt) throw new ToolInputError(`This proposal was sent to ${rec.name}, who has its link, so it is not deleted here. Don can remove it in the editor: ${editorUrl(rec.id)}`);
  await removePage(rec.id);
  return ok(`Deleted the proposal for ${rec.name} (${rec.id}). Its address no longer works.`, { id: rec.id, deleted: true });
}

async function startProposalUpload(args: Args): Promise<ToolResult> {
  only(args, ["id", "what"]);
  if (args.what !== "cover" && args.what !== "video") throw new ToolInputError(`what: "cover" for the cover film or "video" for Don's video.`);
  const rec = await proposalById(args);
  const upload = `https://${ADMIN_HOST}/api/before/records/${rec.id}/${args.what}?ticket=${ticket(rec.id, args.what)}`;
  return ok(
    `Send the file to the upload address with POST, raw bytes as the body, in parts of at most 5 MB: add &offset=<bytes already sent> to each part and &done=1 to the last. The address works for ${TICKET_TTL / 60} minutes.`,
    { id: rec.id, what: args.what, upload, partBytes: 5 * 1024 * 1024, expiresInSeconds: TICKET_TTL, url: urlFor(rec) },
  );
}

const showOut = (s: Showcase) => ({ id: s.id, title: s.title, url: showUrl(s.id), screens: s.screens.length, updatedAt: s.updatedAt });

async function listShowcases(args: Args): Promise<ToolResult> {
  only(args, []);
  const found = await listShows();
  return ok(found.length ? `${found.length} showcase page${found.length === 1 ? "" : "s"}.` : "No showcase pages.", { total: found.length, showcases: found.map(showOut) });
}

async function getShowcase(args: Args): Promise<ToolResult> {
  only(args, ["id"]);
  const id = typeof args.id === "string" ? args.id.trim() : "";
  const found = id ? await loadShow(id) : null;
  if (!found) throw new ToolInputError(`id: no showcase has the id "${id.slice(0, 80)}". Find it with list_showcases.`);
  return ok(`The showcase "${found.title}".`, { ...showOut(found), showcase: found });
}

async function getShowcaseVisits(args: Args): Promise<ToolResult> {
  only(args, ["id", "clear"]);
  const id = typeof args.id === "string" ? args.id.trim() : "";
  const found = id ? await loadShow(id) : null;
  if (!found) throw new ToolInputError(`id: no showcase has the id "${id.slice(0, 80)}". Find it with list_showcases.`);
  if (args.clear === true) {
    await clearVisits(found.id);
    return ok(`The record of visits to "${found.title}" is wiped.`, { id: found.id, visitors: 0, visits: [] });
  }
  const seen = await visitsTo(found);
  return ok(seen.visitors ? `"${found.title}" has been opened by ${seen.visitors} visitor${seen.visitors === 1 ? "" : "s"}.` : `Nobody has opened "${found.title}" yet.`, { id: found.id, title: found.title, ...seen });
}

async function saveShowcase(args: Args): Promise<ToolResult> {
  only(args, ["id", "showcase"]);
  const id = typeof args.id === "string" ? args.id.trim() : "";
  if (!validPageId(id)) throw new ToolInputError("id: lower-case letters, digits and hyphens, 6 to 80 long.");
  if (!args.showcase || typeof args.showcase !== "object" || Array.isArray(args.showcase)) throw new ToolInputError("showcase: must be an object.");
  // The id argument decides where it is saved, whatever the file itself says.
  const checked = checkShowcase({ ...(args.showcase as Args), id });
  if ("problems" in checked) throw new ToolInputError(checked.problems.join(" "));
  let kept;
  try {
    kept = await keepLogos(checked.showcase);
  } catch (e) {
    if (e instanceof AssetError) throw new ToolInputError(e.message);
    throw e;
  }
  const saved = await saveShow(kept);
  return ok(`Saved "${saved.title}". It is live at ${showUrl(saved.id)}. Nothing has been sent to anyone.`, showOut(saved));
}

const HANDLERS: Record<string, (args: Args) => Promise<ToolResult>> = {
  list_showcases: listShowcases,
  get_showcase: getShowcase,
  get_showcase_visits: getShowcaseVisits,
  save_showcase: saveShowcase,
  list_proposals: listProposals,
  get_proposal: getProposal,
  create_proposal: createProposal,
  update_proposal: updateProposal,
  delete_proposal: deleteProposal,
  start_proposal_upload: startProposalUpload,
  list_leads: listLeads,
  get_lead: getLead,
  add_lead: addLead,
  update_lead: updateLead,
  log_conversations: logConversations,
  remove_conversation: dropConversation,
  suggest_people: suggestPeople,
};

export const hasTool = (name: unknown): name is string => typeof name === "string" && Object.hasOwn(HANDLERS, name);

/**
 * Runs a tool. A mistake in the arguments comes back as a tool error the model can read and correct;
 * a failure on our side (a file cannot be read or saved) comes back as a plain tool error too,
 * without detail, is logged, and is handed to `broke`.
 */
export async function callTool(name: string, args: unknown, broke: (error: unknown) => void = () => {}): Promise<ToolResult> {
  const fail = (text: string): ToolResult => ({ content: [{ type: "text", text }], isError: true });
  if (args !== undefined && (args === null || typeof args !== "object" || Array.isArray(args))) return fail("arguments: must be an object.");
  try {
    return await HANDLERS[name]((args as Args) || {});
  } catch (e) {
    if (e instanceof ToolInputError) return fail(e.message);
    console.error(`MCP tool ${name} failed:`, errorLabel(e));
    broke(e);
    return fail("That could not be read or saved. Try again in a moment; if it keeps failing, tell Don.");
  }
}
