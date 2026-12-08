import { SERVER_CARD } from "@/lib/mcp/card";

export const dynamic = "force-static";

const HEADERS = { "Content-Type": "application/mcp-server-card+json; charset=utf-8", "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=3600" };

export function GET() {
  return new Response(JSON.stringify(SERVER_CARD, null, 2), { headers: HEADERS });
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: { ...HEADERS, "Access-Control-Allow-Methods": "GET, OPTIONS" } });
}
