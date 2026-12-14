// A made-up showcase for the tests. Nothing here is a real client.
export const sample = () => ({
  id: "brightwater-k7pm2xqa",
  title: "For Maya",
  from: "Don Demetrius, Gainwright",
  brand: { name: "Brightwater Lettings", paper: "#f3f1ec", ink: "#1b1f3a", accent: "#a13a63" },
  screens: [
    { kind: "intro", eyebrow: "Ten minutes", title: "What AI could do on your site", body: ["Six ideas, one per screen.", "Each one works: try them."] },
    { kind: "cards", eyebrow: "The plan", title: "Where AI fits", body: [], logos: [{ src: "/show/asset/0123456789abcdef.png", alt: "Brightwater <Lettings>" }], centre: "Brightwater", items: [{ label: "Automation", title: "Rent chasers", text: "Drafted each <Monday>.", icon: "auto" }, { label: "Marketing", title: "One voice", text: "Posts from your case studies.", icon: "megaphone" }, { label: "Scale", title: "More homes", text: "Without more staff." }] },
    { kind: "findings", eyebrow: "Before launch", title: "Five things to fix", body: [], items: [{ where: "Homepage", now: "The link to <b>Our story</b> is broken.", better: "Point it at /our-story/." }] },
    { kind: "scheme3d", eyebrow: "The homepage", title: "A scheme, sold", body: [], what: "A moving model of a scheme selling.", where: "At the top of the homepage.", frame: "brightwater.example", homes: 12, stages: [{ label: "Launch", title: "Open", text: "Nothing let yet.", sold: 0 }, { label: "Month 3", title: "Half way", text: "Six let.", sold: 0.5 }, { label: "Month 6", title: "Full", text: "All let.", sold: 1 }] },
    { kind: "table3d", eyebrow: "The programme", title: "Six months, one table", body: ["Step through the months."], seats: 8, stages: [{ label: "Month 1", title: "Start", text: "Meet the group." }, { label: "Month 2", title: "Build", text: "Do the work." }] },
    { kind: "boardroom", panel: ["Chair", "Finance <Director>"], figures: [{ value: "14 of 30", label: "let against target" }], eyebrow: "Try it", title: "Defend your decision", body: [], scenario: "Sales are 20% behind plan with three months left.", ask: "What do you recommend to the board?", material: "The firm lets 400 homes in Leeds.", fallback: "Chair: what would you stop doing to pay for this? And what would make you reverse the decision?" },
    { kind: "healthcheck", eyebrow: "Two minutes", title: "Lettings health check", body: [], material: "Brightwater reviews pricing, marketing and agents.", questions: [{ q: "When was pricing last reviewed?", short: "Pricing", options: ["This month", "This quarter", "Over six months ago"], advice: "Review prices against live comparables." }, { q: "How many agents are instructed?", options: ["One, with targets", "Several, no targets"], advice: "Give each agent a written target." }], fallback: "Here is where I would look first.", closing: "The full check goes further." },
    { kind: "chat", eyebrow: "Ask", title: "Ask Brightwater", body: [], site: "Brightwater Lettings", greeting: "Hello. Ask me about <i>Brightwater</i>.", what: "Your own chatbot.", where: "Bottom corner of every page.", frame: "brightwater.example", material: "Q: Are you an agent? A: No, we are independent.", starters: ["Are you an agent?"], whatsapp: "447700900123", handover: "Continue with Maya on WhatsApp", fallback: "I can't answer that just now. Maya can, on WhatsApp." },
    { kind: "outro", eyebrow: "Next", title: "We build the first one together", body: ["In January."], ctas: [{ label: "Reply to Don", url: "mailto:hello@gainwright.ai" }, { label: "WhatsApp Don", url: "https://wa.me/447700900999" }] },
  ],
});
