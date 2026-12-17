import { ServiceCards } from "@/components/ServicePage";

/** No week numbers here: a Claude set-up, training and a CRM build take very different times (Don, 17 December 2026). */
const STEPS = [
  { icon: "ear", title: "We talk", note: "A free 20 minute call. You leave knowing where to start." },
  { icon: "measure", title: "We measure", note: "The Gain Audit. You get a report with the jobs worth fixing, in order." },
  { icon: "connectors", title: "We fit it", note: "Into your systems, on your real data, with your team in the room." },
  { icon: "routines", title: "We stay on", note: "Ninety days of support, then a visit twice a year to see what's next." },
];

export default function HowWeWork() {
  return (
    <section className="section" id="how">
      <div className="wrap">
        <div className="section-head">
          <div className="mono">
            <b>07</b>How we work
          </div>
          <div>
            <h2 className="display">
              One job at a time, biggest win <span className="ac">first</span>
            </h2>
            <p className="lede" style={{ marginTop: "24px" }}>
              How long it takes depends on the job. You get the timing and a fixed price before we start.
            </p>
            <ServiceCards items={STEPS} steps />
          </div>
        </div>
      </div>
    </section>
  );
}
