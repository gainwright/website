import { BOX, INK, LINES, REST, ROOMS, SIZES, sizeOf } from "./drawing";
import { height, home, pounds } from "./homes";

/** The plan of one floor as a picture to keep, with its sizes and price. Drawn here, in the page's own type. */
export async function planPicture(level: number) {
  const [w, h] = [2000, 1700];
  const c = document.createElement("canvas");
  [c.width, c.height] = [w, h];
  const g = c.getContext("2d")!;
  const css = getComputedStyle(document.querySelector(".tw")!);
  const serif = css.getPropertyValue("--font-tenor") || "sans-serif";
  const sans = css.getPropertyValue("--font-archivo") || "sans-serif";
  await document.fonts.ready;
  const say = (s: string, x: number, y: number, size: number, o: { font?: string; weight?: number; color?: string; align?: CanvasTextAlign } = {}) => {
    g.font = `${o.weight ?? 400} ${size}px ${o.font ?? sans}, sans-serif`;
    g.fillStyle = o.color ?? "#fff";
    g.textAlign = o.align ?? "left";
    g.fillText(s, x, y);
  };
  g.fillStyle = "#141c2a";
  g.fillRect(0, 0, w, h);
  const it = home(level);
  say("Skerryvane", 100, 150, 44, { font: serif, color: "#d3dae6" });
  say(it.name, 100, 250, 92, { font: serif });
  say(it.taken ? "Taken" : `${pounds(it.price)}, example price`, w - 100, 195, 36, { align: "right", weight: 600, color: "#ffc988" });
  say(`${height(level)} m above the water`, w - 100, 248, 32, { align: "right", color: "#d3dae6" });

  const k = (w - 200) / BOX[2];
  g.save();
  g.translate(100 - BOX[0] * k, 300 - BOX[1] * k);
  g.scale(k, k);
  g.lineJoin = "round";
  for (const { kind, d } of LINES) {
    const ink = INK[kind];
    const p = new Path2D(d);
    if (kind === "rest") {
      g.save();
      g.clip(p);
      g.strokeStyle = "#ffffff2e";
      g.lineWidth = 0.09;
      g.beginPath();
      for (let x = -14; x < 32; x += 1.27) (g.moveTo(x, 0), g.lineTo(x - 12, -12));
      g.stroke();
      g.restore();
    } else {
      if (ink.fill !== "none") ((g.fillStyle = ink.fill), g.fill(p));
      if (ink.stroke !== "none") ((g.strokeStyle = ink.stroke), (g.lineWidth = ink.width), g.stroke(p));
    }
  }
  for (const r of ROOMS) {
    say(r.name, r.label[0], -r.label[1], 0.72, { align: "center", weight: 600 });
    const m = sizeOf(r);
    if (m) say(`${m} m²`, r.label[0], -r.label[1] + 0.78, 0.58, { align: "center", color: "#d3dae6" });
  }
  REST.words.forEach((s, i) => say(s, REST.at[0], -REST.at[1] + i * 0.9, 0.62, { align: "center", color: "#d3dae6" }));
  g.restore();

  say(`Inside ${SIZES.inside} m², as shown.   Terrace ${SIZES.outside} m².   Pool ${SIZES.pool}.`, 100, h - 108, 32);
  say("Skerryvane is made up, and so is this home. By Gainwright, gainwright.ai", 100, h - 58, 28, { color: "#d3dae6" });
  return new Promise<Blob>((yes, no) => c.toBlob((b) => (b ? yes(b) : no(new Error("no picture"))), "image/png"));
}
export async function keepPlan(level: number) {
  const url = URL.createObjectURL(await planPicture(level));
  const a = document.createElement("a");
  a.href = url;
  a.download = `skerryvane-${home(level).name.toLowerCase().replace(/ /g, "-")}.png`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
