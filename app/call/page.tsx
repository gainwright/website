import { permanentRedirect } from "next/navigation";

/** The old calendar-only page. /book now goes straight to the calendar, so this keeps old links working. */
export default async function Call({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const given = await searchParams;
  const q = new URLSearchParams();
  for (const key of ["name", "email"]) {
    const value = given[key];
    if (typeof value === "string" && value) q.set(key, value);
  }
  permanentRedirect(q.size ? `/book?${q}` : "/book");
}
