// Every test file runs in its own process, against its own empty folders: a fresh lead file (the
// board's store), a fresh refresh-token file and a fresh folder of pages and proposals. Import this first, before anything from lib/.
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const root = mkdtempSync(path.join(tmpdir(), "gw-mcp-test-"));
process.env.LEADS_DIR = path.join(root, "leads");
process.env.CRM_DIR = path.join(root, "crm");
process.env.MCP_DIR = path.join(root, "mcp");
process.env.PREPITCH_DIR = path.join(root, "prepitch");
process.env.SHOWCASE_DIR = path.join(root, "showcase");
process.env.PREPITCH_KEY = "test-admin-key-123456";
process.env.MCP_TOKEN_SECRET = "a-test-secret-that-is-at-least-32-characters";
process.env.ADMIN_URL = "https://admin.gainwright.ai";
export const LEADS_FILE = path.join(root, "leads", "leads.json");
export const ORIGIN = "https://admin.gainwright.ai";
export const RESOURCE = `${ORIGIN}/mcp`;
