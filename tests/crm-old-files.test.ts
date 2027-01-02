// What the CRM kept in files until January 2027 comes into the database once, whole.
import "./setup";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { passwordMatches, setPassword } from "@/lib/crm/access";
import { listAll, listFor, suggestions } from "@/lib/crm/conversations";
import { db } from "@/lib/crm/db";
import { calendarLinks, crmSettings, people } from "@/lib/db/schema";
import { get, list, update } from "@/lib/leads/store";

const put = (dir: string, name: string, value: unknown) => {
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, name), typeof value === "string" ? value : JSON.stringify(value));
};
const LEADS = process.env.LEADS_DIR!, CRM = process.env.CRM_DIR!;
const old = { createdAt: "2026-12-01T09:00:00.123Z", updatedAt: "2026-12-02T09:00:00.000Z", company: "", relationship: "", channel: "LinkedIn", notes: "Two\nlines", dateSent: "2026-12-01", followUp: "" };

test("a file that cannot be read stops it, and nothing is half done", async () => {
  put(LEADS, "leads.json", [
    { ...old, id: "abcdefghjkmn", name: "Old Client", status: "Client" },
    { ...old, id: "bbcdefghjkmn", name: "Newer", status: "Sent", clientStage: "", partnerStage: "Asked", emails: ["n@example.com"], phone: "1", linkedin: "https://linkedin.com/in/n", followUp: "2027-01-08" },
  ]);
  put(CRM, "conversations.json", "{}");
  await assert.rejects(list());
  await assert.rejects(setPassword("long-enough-pass", null), "no one can choose a new password meanwhile");
});

test("put right, everything is there, in order, with the password", async () => {
  const talk = { at: "2026-12-14T10:00:00.000Z", kind: "Email", direction: "in", title: "Dates", summary: "", link: "", source: "gmail:1", needsReply: true, createdAt: "2026-12-14T11:00:00.000Z" };
  put(CRM, "conversations.json", [{ ...talk, id: "c1", personId: "bbcdefghjkmn" }, { ...talk, id: "c2", personId: "someonedeleted" }]);
  put(CRM, "calendar-links.json", { "cal|a": "bbcdefghjkmn", "cal|b": "", "cal|c": "someonedeleted" });
  const { randomBytes, scryptSync } = await import("node:crypto");
  const salt = randomBytes(16).toString("hex");
  put(CRM, "access.json", { salt, hash: scryptSync("their-old-password", salt, 32).toString("hex"), secret: "s".repeat(64) });
  put(CRM, "google.json", { clientId: "x", refreshToken: "y", calendars: ["cal"] });
  put(CRM, "suggestions.json", [{ id: "zz", name: "Stale", createdAt: "2026-01-01T00:00:00Z", ignored: false }]);
  // Left open, with its last writes not yet folded in, as another copy of the server would have it.
  const lite = new DatabaseSync(path.join(CRM, "crm.db"));
  lite.exec(`PRAGMA journal_mode = WAL; CREATE TABLE suggestions (id TEXT PRIMARY KEY, name TEXT, near TEXT, staff INTEGER, role TEXT, createdAt TEXT, ignored INTEGER);
    INSERT INTO suggestions VALUES ('s1', 'Waiting Wendy', 'mutual', 12, 'Owner', '2027-01-01T00:00:00.000Z', 0), ('s2', 'Passed Pat', NULL, NULL, '', '2027-01-01T00:00:00.000Z', 1)`);

  const all = await list();
  assert.deepEqual(all.map((l) => [l.name, l.clientStage, l.partnerStage, l.emails, l.dateSent, l.followUp]), [["Old Client", "In progress", "", [], "2026-12-01", ""], ["Newer", "", "Asked", ["n@example.com"], "2026-12-01", "2027-01-08"]]);
  assert.equal(all[0].createdAt, old.createdAt);
  assert.equal(all[0].notes, "Two\nlines");
  assert.deepEqual(await listFor("bbcdefghjkmn"), [{ ...talk, id: "c1", personId: "bbcdefghjkmn" }]);
  assert.equal((await listAll()).length, 1);
  const [wendy, ...others] = await suggestions();
  assert.deepEqual([wendy.name, wendy.near, wendy.staff, wendy.role, others.length], ["Waiting Wendy", "mutual", 12, "Owner", 0]);
  assert.equal(await passwordMatches("their-old-password"), true);
  const d = await db();
  assert.deepEqual(Object.fromEntries((await d.select().from(calendarLinks)).map((l) => [l.event, l.personId])), { "cal|a": "bbcdefghjkmn", "cal|b": null, "cal|c": null });
  assert.equal((await d.select().from(crmSettings)).length, 3);
  lite.close();
});

test("it happens once: what is deleted stays deleted, and the files are left alone", async () => {
  const before = readFileSync(path.join(LEADS, "leads.json"), "utf8");
  await update("bbcdefghjkmn", { company: "Changed" });
  const d = await db();
  await d.delete(people);
  delete (globalThis as { __crmReady?: unknown }).__crmReady; // as if the server had started again
  assert.equal(await get("abcdefghjkmn"), null);
  assert.equal(readFileSync(path.join(LEADS, "leads.json"), "utf8"), before);
});
