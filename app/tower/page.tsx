import type { Metadata, Viewport } from "next";
import { Tenor_Sans } from "next/font/google";
import TowerTour from "@/components/tower/TowerTour";
import "./tower.css";

const tenor = Tenor_Sans({ subsets: ["latin"], weight: "400", display: "swap", variable: "--font-tenor" });

const title = "Skerryvane: pick a floor and look out";
const description = "A tower on a bay at dusk. Pick any floor, fly in and walk round. A made-up building, and a demo by Gainwright.";
const share = "https://demo.gainwright.ai/scenes/tower/share.jpg";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "https://demo.gainwright.ai/tower" },
  openGraph: { type: "website", url: "https://demo.gainwright.ai/tower", siteName: "Gainwright", locale: "en_GB", title, description, images: [{ url: share, width: 1200, height: 630 }] },
  twitter: { card: "summary_large_image", title, description, images: [share] },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#1b2536" };

export default function Page() {
  return (
    <div className={tenor.variable}>
      <TowerTour />
    </div>
  );
}
