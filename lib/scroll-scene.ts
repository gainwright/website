// Scroll position picks which picture of a scene is on the canvas, with a quick blend from each to the next, so
// the object glides however slowly the page moves. The same file as src/site/scroll-scene.ts in the Fieldhouse
// repo, where its tests and the skill that renders the pictures live. Change it there first.

type Track = readonly (readonly [progress: number, x: number, y: number])[];
/**
 * `at` is each picture's place in the scene, 0 to 1. They are closer together where things move fast.
 * `of` is which picture goes in each place, when some are shown more than once: closing can be opening backwards.
 * `made` changes with the pictures, and goes in their addresses, as browsers keep them for hours under the same name.
 * `boxes` is where each one sits in the whole width and height: the empty space round the object is cut off, as it is much of the memory.
 */
type PictureSet = { dir: string; count: number; width: number; height: number; ext: string; made?: string; at?: number[]; of?: number[]; boxes?: number[][]; tracks?: Record<string, Track>; sharp?: Sharp };
/** The same pictures at full size, too big to keep them all: only those near the scroll, or the one it rests on. */
type Sharp = { dir: string; width: number; height: number; ext: string; made?: string; boxes: number[][] };
type Manifest = { desktop: PictureSet; mobile?: PictureSet };

/** Something that can draw the scene at any point from 0 to 1. */
export type Source = {
  /** `still` says the scene has come to rest there, so it is worth drawing at its sharpest. */
  draw(progress: number, canvas: HTMLCanvasElement, still?: boolean): void;
  /** Where a named point of the scene is, in the canvas's own pixels, or null when it is not tracked. */
  at?(name: string, progress: number): { x: number; y: number } | null;
  /** The next point, going the way the scroll went (1 down, -1 up), that is one sharp picture and not a blend of two. */
  rest?(progress: number, way: number): number;
  /** The size it was made at. A canvas with more pixels than that costs time and shows nothing new. */
  width?: number;
  height?: number;
};

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** Phones, and tablets held upright: where the words go above the object. The page's CSS uses the same. */
export const STACKED = "(max-width: 767px), (max-width: 1024px) and (orientation: portrait)";
export const CALM = "(prefers-reduced-motion: reduce)";
/** How quickly the picture comes to rest after the scroll has stopped, beside `smooth` while it moves. */
const SETTLE = 12;
/** The furthest ahead of the scroll the picture waits, in progress: a little more than the widest gap between pictures. */
const AHEAD = 0.03;
/** How long the full-size picture takes to fade in over the one it replaces, in milliseconds. */
const SHARPEN = 160;
/** How much of the way from one picture to the next is a blend of the two. Two at once show every edge twice, so it is short. */
const BLEND = 0.25;
/** On a big screen the full-size pictures are kept ready this far ahead of the scroll and behind it, and fetched so many at once. */
const NEAR = { ahead: 10, behind: 3, atOnce: 5 };
/** The most memory the decoded pictures may take, in bytes: a phone slows down, or closes the page, for taking much more. */
const ROOM = { phone: 200e6, other: 320e6 };

/**
 * The pictures in a folder made by the skill's make_frames.py. `only` loads the one picture at that point, and
 * `light` never fetches the full-size ones.
 */
export async function pictures(base: string, { onLoad, signal, only, cover = false, light = false }: { onLoad: () => void; signal: AbortSignal; only?: number; cover?: boolean; light?: boolean }): Promise<Source> {
  const answer = await fetch(`${base}manifest.json`, { signal });
  if (!answer.ok) throw new Error(`The scene's list of pictures answered ${answer.status}`);
  const manifest = (await answer.json()) as Manifest;
  const small = matchMedia(STACKED).matches && manifest.mobile;
  const set = small || manifest.desktop;
  const boxOf = (i: number) => set.boxes?.[i] ?? [0, 0, set.width, set.height];

  // Each picture is decoded once and kept until the scene is taken down. Keeping only those near the scroll meant
  // decoding them all again on every pass, thousands in a minute of scrolling up and down, which heats a phone until
  // it slows. Where they would not all fit, every second or third is used, and blending covers the rest.
  let size = 0;
  for (let i = 0; i < set.count; i++) size += boxOf(i)[2] * boxOf(i)[3] * 4;
  const every = Math.ceil(size / (small ? ROOM.phone : ROOM.other));
  const of = set.of ?? Array.from({ length: set.count }, (_, i) => i);
  const used = of.map((_, i) => i).filter((i) => of[i] % every === 0 || i === of.length - 1);
  // From here a place in the scene is a number from 0 to n - 1, and `shows` is the picture that goes there.
  const n = used.length, shows = used.map((i) => of[i]), stops = used.map((i) => set.at?.[i] ?? i / (of.length - 1));

  const ready: (ImageBitmap | undefined)[] = new Array(set.count);
  let here = -1, loaded = false;
  const picture = async (from: PictureSet | Sharp, i: number): Promise<ImageBitmap | undefined> => {
    try {
      const got = await fetch(`${base}${from.dir}/${String(i).padStart(4, "0")}.${from.ext}${from.made ? `?v=${from.made}` : ""}`, { signal });
      if (!got.ok) return;
      const made = await createImageBitmap(await got.blob());
      if (!signal.aborted) return made;
      made.close();
    } catch { /* One picture missing is covered by its neighbours, and a full-size one by the smaller. */ }
  };
  const load = async (i: number) => {
    const made = await picture(set, i);
    if (!made) return;
    ready[i] = made;
    if (here < 0 || Math.abs(i - shows[here]) <= 16) onLoad();
  };

  // Full-size pictures: `wanted` are kept, nearest first, and any other is let go, whatever arrives in between.
  const sharp = light ? undefined : set.sharp;
  const full = new Map<number, ImageBitmap>(), coming = new Set<number>(), missing = new Set<number>();
  let wanted: number[] = [], since = 0, way = 1;
  const sharpen = (want: number[]) => {
    wanted = want;
    for (const [i, made] of full) if (!want.includes(i)) { made.close(); full.delete(i); }
    for (const i of want) {
      if (coming.size >= NEAR.atOnce) return;
      if (full.has(i) || coming.has(i) || missing.has(i)) continue;
      coming.add(i);
      void picture(sharp!, i).then((made) => {
        coming.delete(i);
        if (signal.aborted) return made?.close();
        if (!made) missing.add(i);
        else if (wanted.includes(i)) { full.set(i, made); onLoad(); }
        else made.close();
        sharpen(wanted);
      });
    }
  };
  /** The pictures round one of them that the scroll is likely to need, going the way it is going. */
  const nearby = (i: number) => {
    const want = [i];
    for (let k = 1; k <= NEAR.ahead; k++) want.push(i + k * way, ...(k <= NEAR.behind ? [i - k * way] : []));
    return [...new Set(want.filter((j) => j >= 0 && j < n).map((j) => shows[j]))];
  };
  signal.addEventListener("abort", () => {
    for (const made of ready) made?.close();
    for (const made of full.values()) made.close();
    ready.fill(undefined); full.clear();
  });
  /** The picture at or before a point, and how far on towards the next one it is. */
  const between = (p: number): [i: number, on: number] => {
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (stops[mid] <= p) lo = mid; else hi = mid; }
    return [lo, clamp((p - stops[lo]) / (stops[hi] - stops[lo] || 1))];
  };

  // Coarse to fine: every 16th picture first, so a fast scroll shows the whole move roughly, then smoothly.
  const order: number[] = [];
  if (only !== undefined) { const [i, on] = between(only); order.push(shows[i + Math.round(on)]); }
  else for (let step = 16; step >= 1; step /= 2) for (let i = 0; i < n; i += step) if (!order.includes(shows[i])) order.push(shows[i]);
  await load(order.shift()!);
  const worker = async () => {
    for (let i = order.shift(); i !== undefined && !signal.aborted; i = order.shift()) await load(i);
  };
  void Promise.all(Array.from({ length: 6 }, worker)).then(() => { loaded = only === undefined; onLoad(); });

  const box = { x: 0, y: 0, w: 0, h: 0 };
  return {
    width: sharp?.width ?? set.width, height: sharp?.height ?? set.height,
    draw(progress, canvas, still) {
      const [i] = between(progress);
      if (here >= 0 && i !== here) way = i > here ? 1 : -1;
      here = i;
      const pen = canvas.getContext("2d");
      if (!pen) return;
      const k = (cover ? Math.max : Math.min)(canvas.width / set.width, canvas.height / set.height);
      box.w = set.width * k; box.h = set.height * k;
      box.x = (canvas.width - box.w) / 2; box.y = (canvas.height - box.h) / 2;
      const put = (what: ImageBitmap, [x, y, w, h]: number[], size: number, how: GlobalCompositeOperation, strength: number) => {
        pen.globalCompositeOperation = how; pen.globalAlpha = strength;
        pen.drawImage(what, box.x + x * size, box.y + y * size, w * size, h * size);
      };
      // The nearest picture that is ready on each side, blended by where the scroll is between the two. While
      // some are still on their way, this keeps the object moving steadily, up or down, where taking
      // whichever is nearest would hop on and back.
      let lo = i, hi = Math.min(n - 1, i + 1);
      while (lo >= 0 && !ready[shows[lo]]) lo--;
      while (hi < n && !ready[shows[hi]]) hi++;
      const a = lo >= 0, b = hi < n;
      if (!a && !b) return;
      let f = a && b && hi > lo ? clamp((progress - stops[lo]) / (stops[hi] - stops[lo])) : a ? 0 : 1;
      // One picture at a time but for a moment, once the two are neighbours. Further apart, the blend is all there is.
      if (hi - lo === 1) f = clamp((f - 0.5) / BLEND + 0.5);
      if (f <= 0.02) f = 0; else if (f >= 0.98) f = 1;
      if (a && b && shows[lo] === shows[hi]) f = 0;
      const parts = ([[lo, 1 - f], [hi, f]] as const).filter(([, strength]) => strength > 0).map(([j, strength]) => [shows[j], strength] as const);
      // A picture drawn bigger than it was made looks soft, so there the full-size ones are used on the move as well.
      // Phones only have them at rest: fetching and decoding them all the while heats a phone until it slows.
      const roam = loaded && !small && k > 1.1;
      let fade = 0;
      if (sharp && (roam || (still && parts.length === 1))) {
        sharpen(roam ? nearby(f < 0.5 ? lo : hi) : [parts[0][0]]);
        // They fade in once they are there to be shown, and start again after one that was not.
        if (parts.every(([j]) => full.has(j))) fade = clamp((performance.now() - (since ||= performance.now())) / SHARPEN);
        else since = 0;
      } else since = 0;
      pen.clearRect(0, 0, canvas.width, canvas.height);
      // "lighter" adds, so the strengths make one whole picture, edges and all.
      for (const [j, strength] of parts) {
        if (fade < 1) put(ready[j]!, boxOf(j), k, "lighter", strength * (1 - fade));
        if (fade > 0) put(full.get(j)!, sharp!.boxes[j], box.w / sharp!.width, "lighter", strength * fade);
      }
      if (since && fade < 1) onLoad();
    },
    at(name, progress) {
      const track = set.tracks?.[name];
      if (!track) return null;
      const found = track.findIndex(([p]) => p >= progress);
      const j = found < 0 ? track.length - 1 : found;
      const a = track[Math.max(0, j - 1)], b = track[j];
      const f = b[0] === a[0] ? 0 : clamp((progress - a[0]) / (b[0] - a[0]));
      return { x: box.x + (a[1] + (b[1] - a[1]) * f) * box.w, y: box.y + (a[2] + (b[2] - a[2]) * f) * box.h };
    },
    rest(progress, way) {
      // Before the first picture or after the last, something else is showing: rest where the scroll is.
      if (progress <= stops[0] || progress >= stops[n - 1]) return progress;
      const [i, on] = between(progress);
      return stops[on > 0 && way > 0 ? i + 1 : i];
    },
  };
}

/** Makes the canvas as sharp as the screen, but no sharper than the pictures: past that it is only slower. */
export function fitCanvas(canvas: HTMLCanvasElement, source?: Source | null): void {
  const { width, height } = canvas.getBoundingClientRect();
  const across = source?.width ? Math.min(width, (height * source.width) / (source.height || 1)) : width;
  const enough = source?.width ? Math.max(1, source.width / (across || 1)) : 2;
  const d = Math.min(devicePixelRatio || 1, 2, enough);
  const w = Math.round(width * d), h = Math.round(height * d);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
}

/** What the section says about itself, read by the browser tests and the skill's check_page.py. */
export type SceneState = { progress: number; frame: number; ready: boolean };

export type SceneOptions = {
  /** The point shown, alone, to someone who has asked for less motion or is saving data. */
  still: number;
  /** The stretch in which the page's CSS uses `--p`. Outside it `--p` holds still, and nothing is restyled as the page scrolls. */
  shade?: readonly [from: number, to: number];
  /** How closely the picture follows the scrollbar. Lower glides more and lags more. */
  smooth?: number;
  /** Fill the canvas and crop the pictures, in place of fitting them whole. */
  cover?: boolean;
  /** Something else to draw, such as live WebGL, in place of pictures. */
  source?: Source;
};

/**
 * Ties a section to the scrollbar until the returned function is called. Inside it: `.scene-stage`
 * (pinned) holding a canvas, and any number of elements with `data-from` and `data-to`, shown
 * between those points. `data-track` pins one to a named point of the scene.
 */
export function mountScene(section: HTMLElement, base: string, { still, shade = [0, 1], smooth = 32, cover, source: given }: SceneOptions): () => void {
  const stage = section.querySelector<HTMLElement>(".scene-stage");
  const canvas = section.querySelector("canvas");
  if (!stage || !canvas) throw new Error("A scene needs a .scene-stage with a canvas in it");
  const parts = [...section.querySelectorAll<HTMLElement>("[data-from]")].map((el) => ({
    el, from: Number(el.dataset.from), to: Number(el.dataset.to), track: el.dataset.track, on: "", x: "", y: "",
  }));
  const calm = matchMedia(CALM);
  const stop = new AbortController();
  const { signal } = stop;
  const state: SceneState = { progress: 0, frame: 0, ready: false };
  Object.assign(section, { sceneState: state });
  let source: Source | null = given ?? null;
  let now = 0, last = 0, raf = 0, dirty = true, resting = false, moving = false, idle = 0, shown = "";
  let was = 0, way = 1;
  // Measured when something changes size, never while scrolling: asking the page for its layout on every tick is slow.
  let top = 0, travel = 1, left = 0, down = 0, scale = 1;
  const measure = () => {
    fitCanvas(canvas, source);
    const s = section.getBoundingClientRect(), g = stage.getBoundingClientRect(), c = canvas.getBoundingClientRect();
    top = s.top + scrollY; travel = Math.max(1, s.height - g.height);
    left = c.left - g.left; down = c.top - g.top; scale = canvas.width / c.width || 1;
    redraw();
  };

  const target = () => clamp((scrollY - top) / travel);
  const paint = () => {
    const p = calm.matches ? still : now;
    state.progress = p;
    state.frame = Math.round(p * 1000);
    const css = clamp(p, shade[0], shade[1]).toFixed(3);
    if (css !== shown) section.style.setProperty("--p", (shown = css));
    source?.draw(p, canvas, resting || calm.matches);
    for (const part of parts) {
      const { el, from, to, track } = part;
      const edge = Math.min(0.035, (to - from) / 3);
      const on = calm.matches ? 1 : Math.min(from <= 0 ? 1 : clamp((p - from) / edge), to >= 1 ? 1 : clamp((to - p) / edge));
      const is = on.toFixed(3);
      if (is !== part.on) { part.on = is; el.style.setProperty("--on", is); el.toggleAttribute("data-on", on > 0.5); }
      const at = track && on > 0 ? source?.at?.(track, p) : null;
      if (!at) continue;
      const x = `${(at.x / scale + left).toFixed(1)}px`, y = `${(at.y / scale + down).toFixed(1)}px`;
      if (x !== part.x) el.style.setProperty("--x", (part.x = x));
      if (y !== part.y) el.style.setProperty("--y", (part.y = y));
    }
  };
  const tick = (t: number) => {
    const dt = last ? Math.min(0.05, (t - last) / 1000) : 0.016, aim = target();
    if (aim !== was) { way = aim > was ? 1 : -1; was = aim; }
    // Once the scroll has stopped, settle on the next whole picture, so what is looked at longest is sharp. It goes
    // on the way the scroll was going, and more gently: the nearest one could be back the other way, seen as a twitch.
    let to = moving ? aim : (source?.rest?.(aim, way) ?? aim);
    // Having settled a little ahead, wait there for the scroll to catch up, where following it would go back.
    if (moving && (now - aim) * way > 0 && Math.abs(now - aim) < AHEAD) to = now;
    last = t; raf = 0;
    now = Math.abs(to - now) < 0.0002 ? to : now + (to - now) * (1 - Math.exp(-dt * (moving ? smooth : SETTLE)));
    const rests = !moving && now === to;
    if (rests !== resting) { resting = rests; dirty ||= rests; }
    if (dirty || now !== state.progress) { dirty = false; paint(); }
    if (now !== to) wake(); else last = 0;
  };
  function wake() { if (!raf && !signal.aborted) raf = requestAnimationFrame(tick); }
  function redraw() { dirty = true; wake(); }

  addEventListener("scroll", () => {
    moving = true;
    clearTimeout(idle);
    idle = window.setTimeout(() => { moving = false; wake(); }, 120);
    wake();
  }, { passive: true, signal });
  calm.addEventListener("change", redraw, { signal });
  // A link in words that are not showing yet can still be tabbed to: bring its part of the scene up.
  section.addEventListener("focusin", (event) => {
    const part = parts.find(({ el }) => el.contains(event.target as Node));
    if (!part || part.el.hasAttribute("data-on") || calm.matches) return;
    const mid = part.to >= 1 ? 1 : (part.from + part.to) / 2;
    window.scrollTo({ top: top + mid * travel });
  }, { signal });
  const sizes = new ResizeObserver(measure);
  for (const el of [document.body, section, stage, canvas]) sizes.observe(el);

  const begin = (made: Source) => {
    source = made; measure(); now = was = target(); state.ready = true;
    section.setAttribute("data-ready", "");
  };
  // A scene further down a page costs nothing until the visitor is a screen away from it.
  const near = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    near.disconnect();
    const saving = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    pictures(base, { signal, onLoad: redraw, cover, light: saving, only: calm.matches || saving ? still : undefined })
      .then((made) => { if (!signal.aborted) begin(made); })
      // The words are all in the page, so without its pictures it is still a page.
      .catch((err: unknown) => { if (!signal.aborted) console.error("The scene's pictures did not load", err); });
  }, { rootMargin: "100% 0px" });
  if (given) begin(given); else near.observe(section);

  return () => { stop.abort(); near.disconnect(); sizes.disconnect(); clearTimeout(idle); cancelAnimationFrame(raf); };
}
