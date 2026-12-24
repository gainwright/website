import type { Metadata, Viewport } from "next";
import { Barlow_Semi_Condensed } from "next/font/google";
import LoftTour from "@/components/loft/LoftTour";
import "./loft.css";

const barlow = Barlow_Semi_Condensed({ subsets: ["latin"], weight: ["500", "700"], display: "swap", variable: "--font-barlow" });

const title = "Ravensholt Lofts: could you stand up in your loft?";
const description = "Lift the roof off a house, try a loft conversion and stand inside it at your own height. A made-up loft firm, and a demo by Gainwright.";
const share = "https://demo.gainwright.ai/scenes/loft/share.jpg";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "https://demo.gainwright.ai/loft" },
  openGraph: { type: "website", url: "https://demo.gainwright.ai/loft", siteName: "Gainwright", locale: "en_GB", title, description, images: [{ url: share, width: 1200, height: 630 }] },
  twitter: { card: "summary_large_image", title, description, images: [share] },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#16242e" };

export default function Page() {
  return (
    <div className={barlow.variable}>
      <LoftTour />
    </div>
  );
}
