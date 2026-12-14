// Don's video message. Phones record in formats and sizes that do not play everywhere, so each
// upload is converted to a small H.264 file that does.
import { spawn } from "node:child_process";
import { promises as fs } from "node:fs";
import { fileOf, load, save } from "./store";

export const MAX_UPLOAD = 700 * 1024 * 1024;
/** A cover film is a few seconds, already prepared for the web, and is served as it arrives. */
export const MAX_COVER = 60 * 1024 * 1024;

/** Saves the first frame of a cover film beside it. If that cannot be done the page falls back to the shared picture. */
export function poster(id: string): Promise<void> {
  return new Promise((resolve) => {
    const child = spawn("ffmpeg", ["-y", "-i", fileOf(id, "cover.mp4"), "-frames:v", "1", "-q:v", "3", fileOf(id, "cover.jpg")], { stdio: "ignore" });
    child.on("error", () => resolve());
    child.on("close", () => resolve());
  });
}

async function finish(id: string, state: "ready" | "failed") {
  const rec = await load(id);
  if (!rec) return;
  rec.video = state;
  if (state === "ready") rec.videoV = Date.now();
  await save(rec);
}

/** Converts the finished upload in the background and marks the record when it is done. */
export function convert(id: string): void {
  const src = fileOf(id, "upload.tmp"), out = fileOf(id, "video.tmp.mp4"), dest = fileOf(id, "video.mp4");
  const args = ["-y", "-i", src, "-vf", "scale='min(720,iw)':-2", "-c:v", "libx264", "-preset", "veryfast", "-crf", "26", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", "-t", "600", out];
  let settled = false;
  const done = async (ok: boolean, keepOriginal = false) => {
    if (settled) return;
    settled = true;
    try {
      if (ok) await fs.rename(out, dest);
      else if (keepOriginal) await fs.rename(src, dest);
      await fs.rm(src, { force: true });
      await fs.rm(out, { force: true });
      await finish(id, ok || keepOriginal ? "ready" : "failed");
    } catch (err) {
      console.error("[before] video finish failed:", err);
      await finish(id, "failed").catch(() => {});
    }
  };
  const child = spawn("ffmpeg", args, { stdio: ["ignore", "ignore", "pipe"] });
  let tail = "";
  child.stderr.on("data", (d: Buffer) => { tail = (tail + d.toString()).slice(-600); });
  // No ffmpeg on this machine (local development): use the upload as it came.
  child.on("error", (err: NodeJS.ErrnoException) => { if (err.code === "ENOENT") void done(false, true); else { console.error("[before] ffmpeg:", err); void done(false); } });
  child.on("close", (code) => { if (code !== 0) console.error("[before] ffmpeg failed:", tail); void done(code === 0); });
}
