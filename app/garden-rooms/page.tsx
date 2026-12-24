import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque } from "next/font/google";
import GardenRoom from "@/components/garden/GardenRoom";
import "./garden-rooms.css";

const bricolage = Bricolage_Grotesque({ subsets: ["latin"], weight: ["400", "700"], display: "swap", variable: "--font-bricolage" });

const title = "Thrushcombe Garden Rooms: try one in the garden";
const description = "Pick the size, the cladding and the doors, then step inside. A made-up garden room firm, and a demo by Gainwright.";
const share = "https://demo.gainwright.ai/scenes/garden-rooms/share.jpg";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "https://demo.gainwright.ai/garden-rooms" },
  openGraph: { type: "website", url: "https://demo.gainwright.ai/garden-rooms", siteName: "Gainwright", locale: "en_GB", title, description, images: [{ url: share, width: 1200, height: 630 }] },
  twitter: { card: "summary_large_image", title, description, images: [share] },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#221d2b" };

export default function Page() {
  return (
    <div className={bricolage.variable}>
      <GardenRoom />
    </div>
  );
}
