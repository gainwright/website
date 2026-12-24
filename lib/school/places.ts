/** Where you can stand in the school, in the Blender scene's metres: x east, y north, z up. */
export type Spot = { name: string; at: [number, number, number]; look: [number, number, number]; fov?: number };
export type Room = {
  id: string;
  name: string;
  line: string;
  /** Where its label floats, and the height you come in from. */
  pin: [number, number, number];
  above: [number, number, number];
  /** Floor you can walk on: x0, y0, x1, y1. */
  walk: [number, number, number, number];
  /** Furniture you can't walk through, the same way round. */
  solid: [number, number, number, number][];
  /** For reflections: the middle, and the room's two corners. */
  probe: [number, number, number];
  box: [number, number, number, number, number, number];
  spots: Spot[];
  /** What tapping a seat does, and how high your eyes are. */
  seats?: { eye: number; look: [number, number, number]; label: (row: number, seat: number) => string };
  shot?: boolean;
};

export const EYE = 1.62;

export const ROOMS: Room[] = [
  {
    id: "classroom",
    name: "Year 6 classroom",
    line: "Pick any desk and see the board from it.",
    pin: [15.7, 4.5, 3.9],
    above: [18.5, 1.5, 9.5],
    walk: [11.7, 0.7, 19.7, 8.5],
    solid: [[13.8, 1, 20.1, 7.45], [11.9, 6.6, 13.2, 8.4]],
    probe: [15.4, 4.4, 1.7],
    box: [11.2, 0, 0, 20.2, 9, 3.2],
    spots: [
      { name: "The doorway", at: [19.75, 8.35, EYE], look: [12.4, 3, 1.15], fov: 66 },
      { name: "The front", at: [12.5, 2.2, EYE], look: [19.6, 5.6, 1.2], fov: 66 },
      { name: "By the window", at: [13.3, 0.75, EYE], look: [18.6, 6.6, 1.1], fov: 68 },
    ],
    seats: { eye: 1.14, look: [11.3, 4.5, 1.45], label: (r, s) => `Row ${r}, desk ${s}` },
  },
  {
    id: "lab",
    name: "Science lab",
    line: "Two pupils to a microscope. Tap a stool to sit at the bench.",
    pin: [31.4, 4.4, 3.9],
    above: [28, 0, 9.5],
    walk: [27, 0.5, 36.2, 8.1],
    solid: [[28.7, 1.1, 30.3, 7.7], [30.9, 1.1, 32.5, 7.7], [33.1, 1.1, 34.7, 7.7], [35, 5.3, 36.4, 7.4]],
    probe: [32.6, 4.45, 1.9],
    box: [26.6, 0, 0, 36.6, 9, 3.2],
    spots: [
      { name: "The doorway", at: [27.3, 0.75, EYE], look: [34.4, 5.4, 1.1], fov: 66 },
      { name: "The front", at: [35.7, 4.7, EYE], look: [28.4, 4.0, 1.05], fov: 68 },
      { name: "Round the back", at: [27.3, 7.6, EYE], look: [34.6, 4, 1.15], fov: 66 },
    ],
    seats: { eye: 1.32, look: [36.5, 3.6, 1.45], label: (r, s) => `Bench ${r}, stool ${s}` },
  },
  {
    id: "library",
    name: "Library",
    line: "Somewhere quiet at lunch. Tap a chair to sit down.",
    pin: [5.5, 4.4, 3.9],
    above: [9, 0, 9.5],
    walk: [0.6, 0.9, 10.5, 8.3],
    solid: [[2.2, 5.9, 6.2, 6.7], [2.2, 3.9, 6.2, 4.7], [7.2, 1.8, 10.2, 3.2], [7.2, 4.5, 10.2, 5.9], [2.9, 1.5, 4.3, 2.9], [10, 6.4, 11, 8.4]],
    probe: [6.7, 3.6, 1.7],
    box: [0, 0, 0, 11, 9, 3.2],
    spots: [
      { name: "The reading tables", at: [10.4, 0.95, EYE], look: [3.4, 6.2, 1.1], fov: 66 },
      { name: "Between the shelves", at: [1.7, 5.3, EYE], look: [8.4, 5.5, 1.05], fov: 66 },
      { name: "The window corner", at: [0.8, 3.7, EYE], look: [7.6, 2.0, 0.95], fov: 66 },
    ],
    seats: { eye: 1.12, look: [5.5, 9, 1.3], label: () => "The window corner" },
  },
  {
    id: "hall",
    name: "Sports hall",
    line: "A full size basketball court. Go on, take a shot.",
    pin: [25.6, 18.2, 8.8],
    above: [15.5, 8, 15],
    walk: [15, 12.4, 36.2, 24.2],
    solid: [],
    probe: [25.6, 18.2, 3],
    box: [14.6, 11.7, 0, 36.6, 24.7, 7.6],
    spots: [
      { name: "The free throw line", at: [29.75, 18.2, 1.68], look: [35, 18.2, 2.45], fov: 62 },
      { name: "The corner", at: [15.5, 12.6, EYE], look: [29, 20.4, 2.3], fov: 66 },
      { name: "The centre circle", at: [25.6, 18.2, EYE], look: [16, 19, 2.2], fov: 66 },
    ],
    shot: true,
  },
  {
    id: "lobby",
    name: "Reception",
    line: "Where you'd sign in. The corridor runs to every room.",
    pin: [23.4, 2.2, 3.9],
    above: [23.4, -4, 8.5],
    walk: [20.8, 0.6, 26, 11],
    solid: [[23.6, 5, 26.2, 8.8], [20.4, 1, 21.3, 5.2]],
    probe: [22.6, 5.2, 1.7],
    box: [20.4, 0, 0, 26.4, 11.5, 3.2],
    spots: [
      { name: "The front door", at: [23.2, 0.8, EYE], look: [23.6, 9, 1.3], fov: 66 },
      { name: "The corridor", at: [27.6, 10.4, EYE], look: [12, 10.25, 1.4], fov: 62 },
      { name: "The desk", at: [22.3, 7.8, EYE], look: [24.6, 1.4, 1.1], fov: 66 },
    ],
  },
];
/** Comfortable chairs, set by hand because each faces its own way: x, y, and what you look at. */
export const ARMCHAIRS: { at: [number, number]; look: [number, number, number] }[] = [
  { at: [2.45, 2.2], look: [9, 2.7, 1.0] },
  { at: [4.7, 2.75], look: [0, 4.2, 1.35] },
  { at: [3.75, 3.35], look: [4.2, 0, 1.3] },
];
