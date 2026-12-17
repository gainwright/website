import ServicePage, { ServiceCards, ServiceSection, serviceMetadata } from "@/components/ServicePage";
import CrmPreview from "@/components/visual/CrmPreview";
import JobTrail from "@/components/visual/JobTrail";
import { FIELDHOUSE } from "@/lib/demos";

export const metadata = serviceMetadata(
  "/crm",
  "Custom CRMs and software for your business · Gainwright",
  "A CRM built around how your business runs, from the first call to the paid invoice. Your old data comes with you. Try one we built.",
);

const MOVING = [
  { icon: "report", title: "Spreadsheets", note: "Every tab, even the one only one person understands. Duplicates get merged on the way in." },
  { icon: "artifacts", title: "Your old CRM", note: "Customers, jobs and notes come out of it before you stop paying for it." },
  { icon: "plugins", title: "What you keep", note: "Happy with Xero or Outlook? They stay, and the CRM talks to them." },
  { icon: "test", title: "Checked first", note: "We run last month's work through it, so you can compare before you switch." },
];
const BEHIND = [
  { icon: "key", title: "Everyone sees their part", note: "Fitters see jobs. Finance sees money. You see the lot." },
  { icon: "ear", title: "A person decides", note: "When it isn't sure, it stops and asks one of you." },
  { icon: "routines", title: "Backed up and watched", note: "We host it and keep an eye on it, so you don't have to." },
  { icon: "code", title: "Started your own?", note: "Good. Bring it with you, and we'll make it safe to put live." },
];

export default function CrmPage() {
  return (
    <ServicePage
      label="CRMs and software"
      title={
        <>
          A CRM that works the way <span className="ac">you do</span>
        </>
      }
      intro="Flick through one we built for a made-up firm. Yours would be built around your own jobs."
      more={{ href: FIELDHOUSE, text: "Try it yourself" }}
      visual={<CrmPreview />}
      ask={
        <>
          Show us the spreadsheet you&apos;d love to <span className="ac">bin</span>
        </>
      }
    >
      <ServiceSection
        id="job"
        n="01"
        label="One job"
        title={
          <>
            One record, from first call to paid <span className="ac">invoice</span>
          </>
        }
      >
        <JobTrail />
      </ServiceSection>
      <ServiceSection
        id="moving"
        n="02"
        label="Your old data"
        title={
          <>
            You don&apos;t start from <span className="ac">empty</span>
          </>
        }
      >
        <ServiceCards items={MOVING} />
      </ServiceSection>
      <ServiceSection
        id="behind"
        n="03"
        label="Behind the scenes"
        title={
          <>
            The bits you&apos;d only notice if they <span className="ac">broke</span>
          </>
        }
      >
        <ServiceCards items={BEHIND} />
      </ServiceSection>
    </ServicePage>
  );
}
