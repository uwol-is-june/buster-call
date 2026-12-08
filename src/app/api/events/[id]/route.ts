import type { NextRequest } from "next/server";
import { getEvent, getPeople } from "@/lib/store";

export async function GET(_req: NextRequest, ctx: RouteContext<"/api/events/[id]">) {
  const { id } = await ctx.params;
  const event = await getEvent(id);
  if (!event) return Response.json({ error: "약속을 찾을 수 없어요" }, { status: 404 });
  const people = await getPeople(id);
  return Response.json({ event, people }, { headers: { "Cache-Control": "no-store" } });
}
