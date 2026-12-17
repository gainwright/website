import ServicePage, { ServiceSection, serviceMetadata } from "@/components/ServicePage";
import DayInRoom from "@/components/visual/DayInRoom";
import Playbook from "@/components/visual/Playbook";
import TrainingSteps from "@/components/visual/TrainingSteps";

export const metadata = serviceMetadata(
  "/training",
  "AI training for your team, on their own work · Gainwright",
  "Seminars on what AI can be trusted with, then days in person on your team's own jobs, with a short playbook for each role.",
);

export default function TrainingPage() {
  return (
    <ServicePage
      label="Training"
      title={
        <>
          Your team, running it without <span className="ac">us</span>
        </>
      }
      intro="People learn this on their own work, with someone sat next to them. So that's how we teach it."
      visual={<TrainingSteps />}
      ask={
        <>
          Tell us who needs to <span className="ac">learn it</span>
        </>
      }
    >
      <ServiceSection
        id="day"
        n="01"
        label="In person"
        title={
          <>
            A day in the <span className="ac">room</span>
          </>
        }
      >
        <DayInRoom />
      </ServiceSection>
      <ServiceSection
        id="playbook"
        n="02"
        label="What they keep"
        title={
          <>
            One page each, so nobody has to <span className="ac">remember</span>
          </>
        }
        line="Pick a role and read their page."
      >
        <Playbook />
      </ServiceSection>
    </ServicePage>
  );
}
