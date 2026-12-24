import type { Metadata, Viewport } from "next";
import { Overpass } from "next/font/google";
import SiteJobs from "@/components/site/SiteJobs";
import "./site-jobs.css";

const overpass = Overpass({ subsets: ["latin"], weight: ["700", "800"], display: "swap", variable: "--font-overpass" });

const title = "Brace & Ledger: stand in the job before you take it";
const description = "Six jobs going on one building site. Pick one, see where you'd be working and have a go on the crane. A made-up recruiter, and a demo by Gainwright.";
const share = "https://demo.gainwright.ai/scenes/site-jobs/share.jpg";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "https://demo.gainwright.ai/site-jobs" },
  openGraph: { type: "website", url: "https://demo.gainwright.ai/site-jobs", siteName: "Gainwright", locale: "en_GB", title, description, images: [{ url: share, width: 1200, height: 630 }] },
  twitter: { card: "summary_large_image", title, description, images: [share] },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#5fa3ea" };

export default function Page() {
  return (
    <div className={overpass.variable}>
      <SiteJobs />
    </div>
  );
}
