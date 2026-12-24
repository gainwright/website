/** Where to stand in the home, and what to look at: x, y from the plan, height above the floor. */
export const PLACES: { name: string; pos: [number, number, number?]; look: [number, number, number]; fov: number }[] = [
  { name: "Terrace", pos: [-10.6, -6.4], look: [-3.4, -1.6, 1.25], fov: 68 },
  { name: "Living room", pos: [1.9, -8.3], look: [-4.6, -3.4, 1.15], fov: 70 },
  { name: "Dining room", pos: [2.7, -2.6], look: [8.4, -7.0, 1.15], fov: 70 },
  { name: "Kitchen", pos: [9.0, -7.9], look: [13.0, -2.6, 1.15], fov: 68 },
  { name: "Bedroom", pos: [-7.5, 1.7], look: [-1.6, 5.9, 0.95], fov: 70 },
  { name: "Bathroom", pos: [0.15, 4.4], look: [2.9, 8.2, 1.05], fov: 70 },
  { name: "Poolside", pos: [-10.2, 7.6], look: [-15.2, -6.0, 0.2], fov: 70 },
];
