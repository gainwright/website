import ServicePage, { ServiceCards, ServiceSection, serviceMetadata } from "@/components/ServicePage";
import ClaudeHub from "@/components/visual/ClaudeHub";
import ClaudeParts from "@/components/visual/ClaudeParts";
import DataRules from "@/components/visual/DataRules";

const title = "Claude set up for your whole team · Gainwright";
const description =
  "One company Claude that knows your business: your files and way of working loaded in, clear rules on data, and someone on your team who can run it.";

export const metadata = serviceMetadata("/claude", title, description);

const ORDER = [
  { icon: "ear", title: "See who uses what", note: "Plenty of teams already use AI on their own logins. We find out where." },
  { icon: "connectors", title: "Move to one account", note: "Company logins, with access set by role." },
  { icon: "skills", title: "Teach it your way", note: "The jobs your best people do, written down as skills." },
  { icon: "key", title: "Hand over the keys", note: "One person on your team learns to run it. We can stay on each month if you want us to." },
];

export default function ClaudePage() {
  return (
    <ServicePage
      label="Claude"
      title={
        <>
          One Claude that knows your <span className="ac">business</span>
        </>
      }
      intro="Pick someone on the team and see what they could ask it on a normal Tuesday."
      visual={<ClaudeHub />}
      ask={
        <>
          Tell us what your team uses <span className="ac">today</span>
        </>
      }
    >
      <ServiceSection
        id="parts"
        n="01"
        label="The parts"
        title={
          <>
            There&apos;s more to it than a chat <span className="ac">box</span>
          </>
        }
      >
        <ClaudeParts />
      </ServiceSection>
      <ServiceSection
        id="rules"
        n="02"
        label="Your data"
        title={
          <>
            Everyone knows what can go <span className="ac">in</span>
          </>
        }
        line="We write the rules with you, then set Claude up to match."
      >
        <DataRules />
      </ServiceSection>
      <ServiceSection
        id="order"
        n="03"
        label="How it goes"
        title={
          <>
            One step at a <span className="ac">time</span>
          </>
        }
      >
        <ServiceCards items={ORDER} steps />
      </ServiceSection>
    </ServicePage>
  );
}
