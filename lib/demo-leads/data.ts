// The leads board demo at /demos/leads. Everything here is made up: the firm (Kestrel Row, a small
// office fit-out company), its staff, its leads and the meeting notes that arrive while you watch.
// No real lead, client or meeting is in this file.

export type Stage = "new" | "discovery" | "survey" | "proposal" | "won" | "lost";

export const STAGES: { id: Stage; label: string }[] = [
  { id: "new", label: "New enquiry" },
  { id: "discovery", label: "Discovery call" },
  { id: "survey", label: "Site survey" },
  { id: "proposal", label: "Proposal sent" },
  { id: "won", label: "Won" },
  { id: "lost", label: "Lost or not now" },
];

export const OPEN_STAGES: Stage[] = ["new", "discovery", "survey", "proposal"];

export const STAFF = {
  MO: "Maya Okafor",
  TH: "Tom Hadley",
  PS: "Priya Shah",
} as const;
export type Owner = keyof typeof STAFF;

export type Source = "Website" | "Referral" | "LinkedIn" | "Phone" | "Granola";

export interface Lead {
  id: string;
  company: string;
  contact: string;
  role: string;
  value: number;
  stage: Stage;
  owner: Owner;
  source: Source;
  next: string;
  /** When the lead was last touched, in ms since 1970. */
  touched: number;
  /** What happened to the lead, newest last. */
  history: { at: number; text: string; note?: string }[];
}

/** A lead as it starts: `ago` is how many hours before the visitor arrived it was last touched. */
export interface SeedLead extends Omit<Lead, "touched" | "history"> {
  ago: number;
  first: string;
}

/** What a meeting note does to the board, read from the call. */
export interface NoteChange {
  lead: string;
  /** Set when the call is with someone not on the board yet. */
  create?: Omit<Lead, "id" | "touched" | "history" | "stage" | "next" | "value">;
  stage?: Stage;
  value?: number;
  next?: string;
}

export interface MeetingNote {
  id: string;
  title: string;
  /** Who was on the call, the firm's own person last. */
  attendees: string[];
  minutes: number;
  summary: string[];
  actions: string[];
  change: NoteChange;
}

export const SEED: SeedLead[] = [
  { id: "brindle", company: "Brindle Coffee Co", contact: "Sam Okoro", role: "Operations lead", value: 18000, stage: "new", owner: "TH", source: "Website", next: "Book an intro call", ago: 3, first: "Enquiry from the website: head office above the roastery, about 15 desks." },
  { id: "juniper", company: "Juniper Vets", contact: "Chris Malik", role: "Practice owner", value: 12000, stage: "new", owner: "PS", source: "Phone", next: "Call back about the reception", ago: 20, first: "Phoned in: wants the reception and two consult rooms refreshed." },
  { id: "otter", company: "Otter Lane Software", contact: "Ruth Adeyemi", role: "Head of People", value: 140000, stage: "discovery", owner: "MO", source: "LinkedIn", next: "Discovery call today", ago: 26, first: "Messaged on LinkedIn: moving offices in the spring, 120 people." },
  { id: "northgate", company: "Northgate Physio", contact: "Laura Kent", role: "Practice manager", value: 24000, stage: "discovery", owner: "PS", source: "Referral", next: "Follow-up call", ago: 52, first: "Referred by Fenwick Architects: a new unit for the clinic." },
  { id: "fenwick", company: "Fenwick Architects", contact: "James Fenwick", role: "Director", value: 52000, stage: "survey", owner: "MO", source: "Referral", next: "Survey debrief", ago: 30, first: "Referred by a past client: a studio of 22 with a model-making room." },
  { id: "greaves", company: "Greaves Accountancy", contact: "Anna Greaves", role: "Partner", value: 22000, stage: "survey", owner: "TH", source: "Website", next: "Survey done, call to follow up", ago: 75, first: "Enquiry from the website: one floor, 18 desks, tired meeting rooms." },
  { id: "marlowe", company: "Marlowe & Pike Solicitors", contact: "Helen Marlowe", role: "Partner", value: 68000, stage: "proposal", owner: "MO", source: "Referral", next: "Proposal review call", ago: 98, first: "Proposal sent: two floors, 40 desks, phased over two years." },
  { id: "calder", company: "Calder Housing Trust", contact: "Mark Ellis", role: "Facilities manager", value: 85000, stage: "proposal", owner: "TH", source: "Website", next: "Waiting on their board", ago: 140, first: "Proposal sent: ground floor offices and a tenant drop-in room." },
  { id: "pennant", company: "Pennant Recruitment", contact: "Zara Hussain", role: "Managing director", value: 31000, stage: "won", owner: "TH", source: "LinkedIn", next: "Fit-out starts 12 Jan", ago: 220, first: "Signed: open-plan floor for 26 and three interview rooms." },
  { id: "saltmarsh", company: "Saltmarsh Brewing", contact: "Ollie Rees", role: "Co-founder", value: 14000, stage: "lost", owner: "PS", source: "Website", next: "None", ago: 400, first: "Went with their own builder for the taproom office." },
];

// The calls that come in while the visitor watches, in order. Each one changes one lead.
export const NOTES: MeetingNote[] = [
  {
    id: "n1",
    title: "Discovery call: Otter Lane Software",
    attendees: ["Ruth Adeyemi", "Dev Patel", "Maya Okafor"],
    minutes: 34,
    summary: [
      "Moving to two floors at Quayside House in April. 120 people now, hiring to 150 by the end of next year.",
      "Want focus rooms, two big meeting rooms and a proper kitchen. Hot desking is fine for half the team.",
      "Budget is about £160,000. Their board signs it off on 28 January.",
    ],
    actions: ["Maya to book the site survey for Tuesday at 10", "Priya to send three case studies of tech offices"],
    change: { lead: "otter", stage: "survey", value: 160000, next: "Site survey Tue 10:00" },
  },
  {
    id: "n2",
    title: "Intro call: Brindle Coffee Co",
    attendees: ["Sam Okoro", "Tom Hadley"],
    minutes: 18,
    summary: [
      "Head office is above the roastery. 15 desks, and the noise from the roaster comes straight through the floor.",
      "Want acoustic panels, a training bar for the baristas and better light.",
      "About £20,000. The work has to happen in their February shutdown week.",
    ],
    actions: ["Tom to send dates for February", "Tom to ask the acoustics supplier for a quote"],
    change: { lead: "brindle", stage: "discovery", value: 21000, next: "Send February dates" },
  },
  {
    id: "n3",
    title: "Call: Wren Theatre Company",
    attendees: ["Alice Moreno", "Priya Shah"],
    minutes: 22,
    summary: [
      "New lead. Alice heard about us from Zara at Pennant Recruitment.",
      "Their offices sit behind the rehearsal rooms: 14 desks, a box office and a green room that doubles as a meeting room.",
      "Thinking £15,000 to £18,000, done before the spring season opens in March.",
    ],
    actions: ["Priya to send the discovery questions", "Priya to book a visit after a matinee"],
    change: {
      lead: "wren",
      create: { company: "Wren Theatre Company", contact: "Alice Moreno", role: "General manager", owner: "PS", source: "Granola" },
      stage: "discovery",
      value: 16500,
      next: "Visit after a matinee",
    },
  },
  {
    id: "n4",
    title: "Proposal review: Marlowe & Pike",
    attendees: ["Helen Marlowe", "David Pike", "Maya Okafor"],
    minutes: 41,
    summary: [
      "Happy with the layout and the finishes. David wants the meeting rooms soundproofed for client calls.",
      "They want to go ahead with phase 1 only, the ground floor, and do the first floor next year.",
      "Phase 1 comes to about £41,000 with the soundproofing.",
    ],
    actions: ["Maya to send a revised quote for phase 1 by Wednesday", "Maya to add phase 2 as a separate lead for next autumn"],
    change: { lead: "marlowe", value: 41000, next: "Revised quote for phase 1 by Wed" },
  },
  {
    id: "n5",
    title: "Survey debrief: Fenwick Architects",
    attendees: ["James Fenwick", "Maya Okafor", "Priya Shah"],
    minutes: 27,
    summary: [
      "Survey done. The raised floor is sound, so the power can run under it.",
      "They keep their model-making bench and want an extractor fitted over it.",
      "Comes to about £58,000 with the extractor and the extra sockets.",
    ],
    actions: ["Priya to send the proposal on Thursday"],
    change: { lead: "fenwick", stage: "proposal", value: 58000, next: "Proposal goes Thursday" },
  },
  {
    id: "n6",
    title: "Call: Calder Housing Trust",
    attendees: ["Mark Ellis", "Tom Hadley"],
    minutes: 12,
    summary: [
      "Their board approved it last night at the full £85,000.",
      "Contract is with their solicitor and should be signed this week. Work starts 3 March.",
    ],
    actions: ["Tom to book the kick-off for 6 January", "Tom to send the deposit invoice once signed"],
    change: { lead: "calder", stage: "won", next: "Kick-off 6 Jan" },
  },
  {
    id: "n7",
    title: "Follow-up: Northgate Physio",
    attendees: ["Laura Kent", "Priya Shah"],
    minutes: 9,
    summary: [
      "The lease on the new unit fell through, so the move is off for now.",
      "They will look again in the summer and want us to quote then.",
    ],
    actions: ["Priya to check back in June"],
    change: { lead: "northgate", stage: "lost", next: "Check back in June" },
  },
  {
    id: "n8",
    title: "Call: Halyard Insurance Brokers",
    attendees: ["Grace Whitfield", "Tom Hadley"],
    minutes: 25,
    summary: [
      "New lead. Grace saw our post about the Pennant office on LinkedIn.",
      "30 desks over one floor, two meeting rooms, and they want the reception to look less like a bank.",
      "No budget set yet. Tom suggested £40,000 to £50,000 for that size and she did not flinch.",
    ],
    actions: ["Tom to book a site survey", "Tom to send the Pennant photos"],
    change: {
      lead: "halyard",
      create: { company: "Halyard Insurance Brokers", contact: "Grace Whitfield", role: "Office manager", owner: "TH", source: "Granola" },
      stage: "discovery",
      value: 45000,
      next: "Book a site survey",
    },
  },
  {
    id: "n9",
    title: "Call: Juniper Vets",
    attendees: ["Chris Malik", "Priya Shah"],
    minutes: 15,
    summary: [
      "Smaller than it sounded: the reception and one consult room, not two.",
      "Wants wipe-clean surfaces and a separate waiting corner for cats.",
      "About £9,000. Can do the survey next Monday morning before surgery.",
    ],
    actions: ["Priya to survey Monday at 8"],
    change: { lead: "juniper", stage: "survey", value: 9000, next: "Survey Mon 08:00" },
  },
  {
    id: "n10",
    title: "Follow-up: Greaves Accountancy",
    attendees: ["Anna Greaves", "Tom Hadley"],
    minutes: 19,
    summary: [
      "Liked the survey drawings. They want the two meeting rooms knocked into one with a folding wall.",
      "Comes to about £24,500. Anna wants the proposal before the partners meet on Friday.",
    ],
    actions: ["Tom to send the proposal by Thursday"],
    change: { lead: "greaves", stage: "proposal", value: 24500, next: "Partners decide Friday" },
  },
  {
    id: "n11",
    title: "Survey debrief: Otter Lane Software",
    attendees: ["Ruth Adeyemi", "Maya Okafor"],
    minutes: 31,
    summary: [
      "Survey went well. The second floor needs new air handling, the first floor is fine.",
      "Ruth wants a breakout space big enough for the whole company on Fridays.",
      "Comes to £158,000. The proposal goes to their board on 28 January.",
    ],
    actions: ["Maya to send the proposal by the 20th", "Priya to draw the Friday breakout layout"],
    change: { lead: "otter", stage: "proposal", value: 158000, next: "Their board decides 28 Jan" },
  },
  {
    id: "n12",
    title: "Call: Brindle Coffee Co",
    attendees: ["Sam Okoro", "Tom Hadley"],
    minutes: 8,
    summary: ["Sam is happy with the February dates and the acoustic quote. Going ahead at £21,000, deposit paid today."],
    actions: ["Tom to order the panels", "Tom to book the fitters for shutdown week"],
    change: { lead: "brindle", stage: "won", next: "Fit-out in February shutdown week" },
  },
];
