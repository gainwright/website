import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SiteInteractions from "@/components/SiteInteractions";
import Hero from "@/components/sections/Hero";
import CatchUp from "@/components/sections/CatchUp";
import FirstCall from "@/components/sections/FirstCall";
import Audit from "@/components/sections/Audit";
import FittedWork from "@/components/sections/FittedWork";
import Clients from "@/components/sections/Clients";
import Monthly from "@/components/sections/Monthly";
import HowWeWork from "@/components/sections/HowWeWork";
import Studio from "@/components/sections/Studio";
import BookACall from "@/components/sections/BookACall";

/** What Google reads to show the business by name, with its logo and what it does. Only facts the page itself states. */
const business = {
  "@context": "https://schema.org",
  "@type": "ProfessionalService",
  name: "Gainwright",
  url: "https://gainwright.ai",
  logo: "https://gainwright.ai/brand/gainwright-mark.svg",
  image: "https://gainwright.ai/opengraph-image.png",
  description:
    "We find where small to medium, owner-run firms lose time and money, set Claude up to fix it, and teach your team to run it without us. We also build custom CRMs and software.",
  areaServed: "GB",
  sameAs: ["https://www.linkedin.com/company/gainwright"],
  founder: [
    { "@type": "Person", name: "Don Demetrius" },
    { "@type": "Person", name: "Ivan Sesar" },
  ],
  makesOffer: [
    { "@type": "Offer", name: "A free 20 minute call", url: "https://gainwright.ai/book", price: "0", priceCurrency: "GBP" },
    { "@type": "Offer", name: "The Wright Day" },
    { "@type": "Offer", name: "The Gain Audit" },
    { "@type": "Offer", name: "The monthly plan" },
    { "@type": "Offer", name: "Claude, set up properly", url: "https://gainwright.ai/claude" },
    { "@type": "Offer", name: "Team training", url: "https://gainwright.ai/training" },
    { "@type": "Offer", name: "Custom CRM and software", url: "https://gainwright.ai/crm" },
  ],
};

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(business).replace(/</g, "\\u003c") }} />
      <Header home />
      <main>
        <Hero />
        <Studio />
        <CatchUp />
        <FirstCall />
        <HowWeWork />
        <Audit />
        <Monthly />
        <FittedWork />
        <Clients />
        <BookACall />
      </main>
      <Footer home />
      <SiteInteractions />
    </>
  );
}
