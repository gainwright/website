import { onCrane, onDigger, type P3 } from "./plan";

export type Note = { name: string; say: string; at: P3 };
export type Job = {
  id: string;
  /** As it would be on a job advert. */
  name: string;
  /** For its marker on a phone. */
  short: string;
  where: string;
  pay: number;
  hours: string;
  start: string;
  ticket: string;
  say: string;
  /** Eye and what it looks at. */
  pos: P3;
  look: P3;
  fov: number;
  /** From the spot out to open air, where a flight can start. */
  way: P3[];
  /** Where its marker goes when you look from outside. */
  mark: P3;
  notes: Note[];
  /** Turns with the crane: everything above is measured along the jib. */
  turns?: boolean;
};

/** Six made-up jobs on one made-up site, from the ground up. Pay is an example. */
export const JOBS: Job[] = [
  {
    id: "digger",
    name: "360 digger driver",
    short: "Digger",
    where: "On the drain run",
    pay: 210,
    hours: "7.30 to 5",
    start: "Next Monday",
    ticket: "CPCS A59",
    say: "Dig the drain run along the front of the building. You get the same machine every day.",
    pos: onDigger([-0.79, 0.05, 2.5]),
    look: onDigger([-0.5, 6, 1.75]),
    fov: 70,
    way: [onDigger([-2.6, -0.5, 2.9]), onDigger([-5, -2.2, 4.6])],
    mark: onDigger([0, 0, 3.6]),
    notes: [
      { name: "The trench", say: "1.7 metres deep. The blue boxes hold the sides up while the pipe goes in.", at: [9.6, -15.6, -0.1] },
      { name: "The bucket", say: "It holds about a cubic metre. The cones are as far as anyone else can come.", at: onDigger([0.2, 6.3, 0.4]) },
    ],
  },
  {
    id: "manager",
    name: "Site manager",
    short: "Manager",
    where: "In the site office",
    pay: 320,
    hours: "7 to 5",
    start: "In two weeks",
    ticket: "SMSTS",
    say: "Run the day from up here. Two foremen, about forty people on site.",
    pos: [-3.3, -23.95, 4.72],
    look: [-10.4, -26.2, 4.2],
    fov: 70,
    way: [[-1.2, -24.35, 4.85], [1.6, -24.2, 6.2]],
    mark: [-6, -27, 6.6],
    notes: [
      { name: "The programme", say: "Four weeks at a glance. The top floor gets poured next.", at: [-7.55, -28.8, 4.75] },
      { name: "Your desk", say: "It looks straight out at the building.", at: [-7.4, -23.75, 3.95] },
      { name: "The drawings", say: "Level 3 is on top because that's where the questions are this week.", at: [-6.4, -26.7, 3.85] },
    ],
  },
  {
    id: "electrician",
    name: "First fix electrician",
    short: "Electrician",
    where: "On the third floor",
    pay: 230,
    hours: "7.30 to 4.30",
    start: "Next Monday",
    ticket: "ECS gold card",
    say: "Cables in before the boards go on. Twelve flats on this floor, then up one.",
    pos: [-1.6, -7.5, 11.85],
    look: [8.4, -2.4, 11.45],
    fov: 70,
    way: [[-0.6, -9.5, 11.95], [-0.8, -13, 12.4]],
    mark: [6, -9, 11.8],
    notes: [
      { name: "Cable tray", say: "It's up already, the full length of the floor.", at: [4.4, -2.3, 13.0] },
      { name: "The studs", say: "Boards are on one side only, so you can still get at the back boxes.", at: [2.6, -6.0, 11.6] },
      { name: "The podium", say: "You work off this. No ladders on this site.", at: [7.4, -2.4, 12.2] },
    ],
  },
  {
    id: "scaffolder",
    name: "Advanced scaffolder",
    short: "Scaffolder",
    where: "On the top lift",
    pay: 230,
    hours: "7.30 to 4.30",
    start: "Straight away",
    ticket: "CISRS Advanced",
    say: "One more lift to go up, then you strike it from the top as the brickwork is done.",
    pos: [-16.1, 7.3, 21.75],
    look: [-17.0, -8, 20.7],
    fov: 70,
    way: [[-16.3, 9.6, 22.2], [-16.8, 13.2, 23.4]],
    mark: [-16.8, -8, 17],
    notes: [
      { name: "The boards", say: "Five wide, 20 metres up, with a double rail and a toe board all the way along.", at: [-16.1, 1.4, 20.15] },
      { name: "The tag", say: "Green means it was checked this week. You sign it.", at: [-16.6, -4.6, 21.1] },
    ],
  },
  {
    id: "fixer",
    name: "Steel fixer",
    short: "Steel fixer",
    where: "On the top deck",
    pay: 225,
    hours: "7.30 to 5",
    start: "Next Monday",
    ticket: "CSCS blue card",
    say: "Two layers of bar to tie before the pour. The crane drops it next to you.",
    pos: [-12.7, -5.3, 21.95],
    look: [4, -1.6, 21.7],
    fov: 70,
    way: [[-14.6, -7, 23.4], [-18.4, -11.4, 25]],
    mark: [2, -6, 21.2],
    notes: [
      { name: "The bar", say: "12 mm at 250 centres, both ways. The top layer starts further along.", at: [-8.6, -7.4, 20.25] },
      { name: "The columns", say: "Starter bars for the next floor up. The orange caps stay on.", at: [-9, -3, 21.5] },
      { name: "The next lift", say: "Bar comes up on the crane and lands on these timbers.", at: [0.65, -3.35, 20.5] },
    ],
  },
  {
    id: "crane",
    name: "Tower crane operator",
    short: "Crane",
    where: "In the crane cab",
    pay: 240,
    hours: "7.30 to 5",
    start: "In two weeks",
    ticket: "CPCS A04",
    say: "Your own cab, 37 metres up. There's a load on the hook if you want a go.",
    pos: [0.6, -2.25, 37.12],
    look: [15.5, -0.6, 24],
    fov: 72,
    way: [[0.3, -4.6, 37.6], [-0.8, -8.4, 38.6]],
    mark: [1, -2.25, 37],
    turns: true,
    notes: [],
  },
];

export const pounds = (n: number) => `£${n.toLocaleString("en-GB")}`;

/** A job's places on the site, wherever the crane is pointing. */
export function placed(j: Job, turn: number): Job {
  if (!j.turns) return j;
  const f = (p: P3) => onCrane(p, turn);
  return { ...j, pos: f(j.pos), look: f(j.look), way: j.way.map(f), mark: f(j.mark) };
}
