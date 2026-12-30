// A stand-in for OpenAI: records what Codex sends and answers with a scripted list of replies.
import { createServer } from "node:http";
export async function mockOpenAI(script) {
  const seen = [];
  const s = createServer(async (req, res) => {
    let b = "";
    for await (const c of req) b += c;
    if (!req.url.endsWith("/responses")) return res.writeHead(404).end("{}");
    const body = JSON.parse(b);
    seen.push(body);
    const item = script[Math.min(seen.length - 1, script.length - 1)];
    if (item.hang) return;
    res.writeHead(200, { "Content-Type": "text/event-stream" });
    const ev = (type, o) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...o })}\n\n`);
    ev("response.created", { response: { id: "r" } });
    ev("response.output_item.done", { output_index: 0, item });
    ev("response.completed", { response: { id: "r", usage: { input_tokens: 1, input_tokens_details: { cached_tokens: 0 }, output_tokens: 1, output_tokens_details: { reasoning_tokens: 0 }, total_tokens: 2 } } });
    res.end();
  });
  await new Promise((ok) => s.listen(0, "0.0.0.0", ok));
  return { port: s.address().port, seen, close: () => (s.closeAllConnections(), s.close()) };
}
export const say = (text) => ({ type: "message", role: "assistant", id: "m", content: [{ type: "output_text", text }] });
export const call = (name, args, extra = {}) => ({ type: "function_call", id: "f", call_id: `c${Math.random()}`, name, arguments: JSON.stringify(args), ...extra });
/** The model's "exec" tool: JavaScript that calls its other tools. */
export const js = (input) => ({ type: "custom_tool_call", id: "x", call_id: `x${Math.random()}`, name: "exec", input });
