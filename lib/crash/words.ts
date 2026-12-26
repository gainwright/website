/**
 * What a crash report may say. An error's message can quote what someone typed ("Smith" is not valid JSON),
 * so quoted text, email addresses and long numbers come out before it is sent, and so does everything after
 * the ? in an address. What is left still says what went wrong.
 * Fieldhouse has the same function (src/tracking/crash-words.ts): change both.
 */
export function safeWords(message: unknown): string {
  const text = typeof message === "string" ? message : "";
  // A failed query quotes the names of tables and columns, and leaves what it was asked to save to `params`.
  const query = /^Failed query:/i.test(text);
  return text
    // A database error lists the values it was given on a line of their own.
    .split(/\bparams:/i)[0]
    .slice(0, 2000)
    .replace(/(\b[a-z][a-z0-9+.-]*:\/\/[^\s?#"'`)]*)[?#][^\s"'`)]*/gi, "$1")
    .replace(/[^\s@"'`<>()]+@[^\s@"'`<>()]+/g, "[email]")
    .replace(/(\b(?:relation|column|table|constraint) )?("[^"]*"|“[^”]*”|`[^`]*`)/g, (all, named, quoted) => ((query || named) && /^"[a-z_]{1,40}"$/.test(quoted) ? all : `${named ?? ""}[text]`))
    // The name of the piece of code that was missing stays: Cannot read properties of undefined (reading 'price').
    .replace(/(\b(?:reading|setting|evaluating) )?(?<!\w)'([^'\n]*)'(?!\w)/g, (all, code) => (code ? all : "[text]"))
    .replace(/\+?\d[\d ()-]{4,}\d/g, "[number]")
    .trim()
    .slice(0, 300);
}

type Bag = Record<string, unknown>;
const isBag = (v: unknown): v is Bag => typeof v === "object" && v !== null && !Array.isArray(v);
const bare = (v: string) => v.split(/[?#]/)[0];

/** Cleans the errors in a PostHog $exception event, in place: their words, and the addresses in their stack. */
export function cleanCrash(properties: Bag | undefined): void {
  const list = properties?.$exception_list;
  if (!Array.isArray(list)) return;
  for (const item of list) {
    if (!isBag(item)) continue;
    item.value = safeWords(item.value);
    const frames = isBag(item.stacktrace) ? item.stacktrace.frames : null;
    if (!Array.isArray(frames)) continue;
    for (const frame of frames) if (isBag(frame)) for (const key of ["filename", "abs_path"]) if (typeof frame[key] === "string") frame[key] = bare(frame[key]);
  }
}

/** Not crashes: a request called off because the visitor moved on, and a browser's note to itself about layout. */
export function notACrash(error: unknown, message = ""): boolean {
  const said = error instanceof Error ? error.message : typeof error === "string" ? error : message;
  if (error instanceof Error && error.name === "AbortError") return true;
  // Another site's script, about which a browser tells us nothing.
  return /^ResizeObserver loop|^Script error\.?$/.test(said) || (error == null && !said);
}
