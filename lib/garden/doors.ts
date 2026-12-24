import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Choice } from "./options";

const H = 2.1;
const DEEP = 0.05;

/** One leaf: a slim frame round a pane, its hinge edge at x = 0. Its light is painted on by which way each side faces. */
function frame(w: number, handle: number | null) {
  const s = 0.055;
  const bar = (x0: number, y0: number, x1: number, y1: number, d = DEEP, z = 0) => new THREE.BoxGeometry(x1 - x0, y1 - y0, d).translate((x0 + x1) / 2, (y0 + y1) / 2, z);
  const parts = [bar(0.004, 0.012, s, H - 0.012), bar(w - s, 0.012, w - 0.004, H - 0.012), bar(s, 0.012, w - s, 0.012 + s * 1.3), bar(s, H - 0.012 - s, w - s, H - 0.012)];
  if (handle !== null) for (const z of [0.045, -0.045]) parts.push(bar(handle - 0.011, 0.98, handle + 0.011, 1.12, 0.012, z), bar(handle - 0.011, 1.03, handle + 0.011, 1.05, 0.04, z / 1.6));
  const g = mergeGeometries(parts)!;
  const n = g.attributes.normal;
  const c = new Float32Array(n.count * 4);
  for (let i = 0; i < n.count; i++) {
    // Out is +z. The canopy keeps the sun off the top half.
    const v = Math.sqrt(0.2 + 0.42 * Math.max(0, n.getZ(i)) + 0.14 * Math.abs(n.getX(i)));
    c.set([v, v, v, 0.62], i * 4);
  }
  g.setAttribute("color", new THREE.BufferAttribute(c, 4));
  return g;
}

/** The doors for one room: three kinds, each opened by a number from 0 to 1. */
export class Doors {
  readonly group = new THREE.Group();
  private leaves: { at: THREE.Group; w: number }[] = [];
  private kind: Choice["doors"] = "bifold";
  private wide = 1;
  constructor(
    private metal: THREE.Material,
    private glass: THREE.Material,
  ) {
    this.group.position.z = -0.1;
  }

  build(kind: Choice["doors"], x0: number, x1: number) {
    for (const o of this.leaves) o.at.traverse((m) => (m as THREE.Mesh).geometry?.dispose());
    this.group.clear();
    this.leaves = [];
    this.kind = kind;
    const wide = (this.wide = x1 - x0);
    this.group.position.x = x0;
    const widths = kind === "french" ? [(wide - 1.7) / 2, 0.85, 0.85, (wide - 1.7) / 2] : Array<number>(wide > 3.8 ? 4 : 3).fill(wide / (wide > 3.8 ? 4 : 3));
    widths.forEach((w, i) => {
      const at = new THREE.Group();
      const handle = kind === "french" ? (i === 1 ? w - 0.028 : i === 2 ? 0.028 : null) : kind === "bifold" ? (i === widths.length - 1 ? w - 0.028 : null) : i === 0 ? w - 0.028 : null;
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.1, H - 0.14).translate(w / 2, H / 2, 0), this.glass);
      pane.renderOrder = 5;
      at.add(new THREE.Mesh(frame(w, handle), this.metal), pane);
      this.group.add(at);
      this.leaves.push({ at, w });
    });
  }

  open(t: number) {
    const put = (i: number, x: number, z: number, turn: number) => {
      const g = this.leaves[i].at;
      g.position.set(x, 0, z);
      g.rotation.y = turn;
    };
    if (this.kind === "bifold") {
      // A zigzag from the left. Every other hinge swings out over the deck.
      const a = t * 1.46;
      let x = 0;
      this.leaves.forEach(({ w }, i) => {
        const out = i % 2 === 0;
        put(i, x, out ? 0 : Math.sin(a) * w, out ? -a : a);
        x += Math.cos(a) * w + (t > 0.5 ? (t - 0.5) * 0.05 : 0);
      });
    } else if (this.kind === "slide") {
      // Each on its own track, all ending up behind the last.
      let x = 0;
      const last = this.wide - this.leaves[this.leaves.length - 1].w;
      this.leaves.forEach(({ w }, i) => {
        put(i, x + (last - x) * t, 0.055 - i * (0.11 / (this.leaves.length - 1)), 0);
        x += w;
      });
    } else {
      const f = this.leaves[0].w;
      const a = t * 1.9;
      put(0, 0, 0, 0);
      put(1, f, 0, -a);
      // The right-hand leaf hangs from its far edge.
      const w = this.leaves[2].w;
      const hx = f + 2 * w;
      put(2, hx - Math.cos(a) * w, Math.sin(a) * w, a);
      put(3, hx, 0, 0);
    }
  }
}
