import type { Metadata } from "next";
import LeadsDemo from "@/components/demo-leads/LeadsDemo";

const title = "Leads board demo · Gainwright";
const description =
  "A lead board for a made-up fit-out firm. Sales call notes come in the way they would from Granola, and the board moves leads, values and next steps on its own.";

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description },
  twitter: { title, description },
};

export default function Page() {
  return <LeadsDemo />;
}
