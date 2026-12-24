import type { Metadata, Viewport } from "next";
import { Besley } from "next/font/google";
import SchoolTour from "@/components/school/SchoolTour";
import "./school.css";

const besley = Besley({ subsets: ["latin"], weight: ["500"], display: "swap", variable: "--font-besley" });

const title = "Tarnbeck School: come and have a look round";
const description = "A made-up school you can walk round in your browser. Lift the roof off, tap a room and sit at any desk. A demo by Gainwright.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "https://demo.gainwright.ai/school" },
  openGraph: { type: "website", url: "https://demo.gainwright.ai/school", siteName: "Gainwright", locale: "en_GB", title, description, images: [{ url: "https://demo.gainwright.ai/scenes/school/share.jpg", width: 1200, height: 630 }] },
  twitter: { card: "summary_large_image", title, description, images: ["https://demo.gainwright.ai/scenes/school/share.jpg"] },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#16294a" };

export default function Page() {
  return (
    <div className={besley.variable}>
      <SchoolTour />
    </div>
  );
}
