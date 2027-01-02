// The database tables, set up the way Don's app template does it. A change here needs a migration:
// `npm run db:generate -- --name <what-changed>` writes the next numbered SQL file in drizzle/, which the app
// applies when it starts (lib/db/client.ts). Read that SQL and commit it with the change. Never edit an old one.
import { sql } from "drizzle-orm";
import { bigint, boolean, check, date, index, integer, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";

const moment = (name: string) => timestamp(name, { withTimezone: true, precision: 3 });
/** The order things were added in. */
const position = () => bigint("position", { mode: "number" }).generatedAlwaysAsIdentity();
const words = (name: string) => text(name).notNull().default("");

/** Everyone in the CRM (lib/leads/store.ts). An empty stage means they are not on that board. */
export const people = pgTable("people", {
  id: text("id").primaryKey(),
  position: position(),
  createdAt: moment("created_at").notNull().defaultNow(),
  updatedAt: moment("updated_at").notNull().defaultNow(),
  name: words("name"),
  company: words("company"),
  relationship: words("relationship"),
  status: words("status"),
  clientStage: words("client_stage"),
  partnerStage: words("partner_stage"),
  emails: text("emails").array().notNull().default(sql`'{}'::text[]`),
  phone: words("phone"),
  linkedin: words("linkedin"),
  channel: words("channel"),
  notes: words("notes"),
  dateSent: date("date_sent", { mode: "string" }),
  followUp: date("follow_up", { mode: "string" }),
});

/** What has been said with each person (lib/crm/conversations.ts). Goes when they do. */
export const conversations = pgTable(
  "conversations",
  {
    id: text("id").primaryKey(),
    position: position(),
    personId: text("person_id").notNull().references(() => people.id, { onDelete: "cascade" }),
    at: moment("at").notNull(),
    kind: text("kind").notNull(),
    direction: words("direction"),
    title: words("title"),
    summary: words("summary"),
    link: words("link"),
    source: words("source"),
    needsReply: boolean("needs_reply").notNull().default(false),
    createdAt: moment("created_at").notNull().defaultNow(),
  },
  (t) => [index("conversations_person_source").on(t.personId, t.source)],
);

/** Which person an event is with, when Don has said so. No person means "no one", whatever the event's title says. */
export const calendarLinks = pgTable("calendar_links", {
  event: text("event").primaryKey(),
  personId: text("person_id").references(() => people.id, { onDelete: "set null" }),
});

/** People put forward for Don to keep or pass on, Scout's included. */
export const suggestions = pgTable(
  "suggestions",
  {
    id: text("id").primaryKey(),
    position: position(),
    createdAt: moment("created_at").notNull().defaultNow(),
    name: text("name").notNull(),
    email: words("email"),
    company: words("company"),
    why: words("why"),
    linkedin: words("linkedin"),
    link: words("link"),
    comment: words("comment"),
    message: words("message"),
    near: text("near", { enum: ["connected", "mutual", "commented"] }),
    via: words("via"),
    role: words("role"),
    place: words("place"),
    staff: integer("staff"),
    ignored: boolean("ignored").notNull().default(false),
  },
  (t) => [check("suggestions_near", sql`${t.near} in ('connected', 'mutual', 'commented')`), check("suggestions_staff", sql`${t.staff} > 0`)],
);

/** One row each for the CRM's password (a hash), its link to Google, and a note of what was brought over from the old files. */
export const crmSettings = pgTable("crm_settings", { key: text("key").primaryKey(), value: jsonb("value").notNull() });
