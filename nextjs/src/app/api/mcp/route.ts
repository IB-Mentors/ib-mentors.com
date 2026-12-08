// Public MCP server, read-only except send_enquiry (Streamable HTTP, JSON) at /api/mcp. Its server card is at /api/mcp/server-card.
// Protocol in lib/mcp/protocol.ts, tools in lib/mcp/tools.ts, repo with the connect table: IB-Mentors/ibmentors-mcp.
import { SITE_URL } from "@/lib/site";
import { handleMessage, PROTOCOLS, type RpcResponse } from "@/lib/mcp/protocol";
import { allow, clientIp } from "@/lib/mcp/ratelimit";

export const dynamic = "force-dynamic";

const MAX_BODY = 64_000;
const MAX_BATCH = 20;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Authorization, MCP-Protocol-Version, Mcp-Session-Id",
  "Access-Control-Max-Age": "86400",
};

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers },
  });

const rpcError = (code: number, message: string, status: number, headers?: Record<string, string>) =>
  json({ jsonrpc: "2.0", id: null, error: { code, message } }, status, headers);

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

// No event stream (the spec allows 405). A person who opens the address in a browser is sent to the site.
export function GET(req: Request) {
  if (req.headers.get("accept")?.includes("text/html")) return Response.redirect(`${SITE_URL}/`, 302);
  return rpcError(-32000, "This MCP server takes POST requests only.", 405, { Allow: "POST, OPTIONS" });
}

export function DELETE() {
  return rpcError(-32000, "This server keeps no sessions.", 405, { Allow: "POST, OPTIONS" });
}

export async function POST(req: Request) {
  const ip = clientIp(req);
  if (!allow(`mcp:${ip}`, 120, 60_000)) return rpcError(-32000, "Too many requests. Try again in a minute.", 429, { "Retry-After": "60" });

  const version = req.headers.get("mcp-protocol-version");
  if (version && !PROTOCOLS.includes(version)) return rpcError(-32000, `Unsupported MCP-Protocol-Version: ${version}`, 400);

  const raw = await req.text();
  if (raw.length > MAX_BODY) return rpcError(-32600, "Request too large.", 413);

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return rpcError(-32700, "Parse error", 400);
  }

  if (Array.isArray(body)) {
    if (!body.length || body.length > MAX_BATCH) return rpcError(-32600, "Invalid Request", 400);
    const replies = (await Promise.all(body.map((m) => handleMessage(m, { ip })))).filter((r): r is RpcResponse => r !== null);
    return replies.length ? json(replies) : new Response(null, { status: 202, headers: CORS });
  }

  const reply = await handleMessage(body, { ip });
  return reply ? json(reply) : new Response(null, { status: 202, headers: CORS });
}
