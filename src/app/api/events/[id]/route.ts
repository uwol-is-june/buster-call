import type { NextRequest } from "next/server";
import { checkAdminKey, deleteEvent, getEvent, getPeople, getStoredEvent, prunePeople, saveEvent } from "@/lib/store";
import { slotKey, timeSlots, type EventData } from "@/lib/types";
import { parseEventInput } from "@/lib/validate";

export async function GET(_req: NextRequest, ctx: RouteContext<"/api/events/[id]">) {
  const { id } = await ctx.params;
  const event = await getEvent(id);
  if (!event) return Response.json({ error: "약속을 찾을 수 없어요" }, { status: 404 });
  const people = await getPeople(id);
  return Response.json({ event, people }, { headers: { "Cache-Control": "no-store" } });
}

/** 약속 수정 (만든 사람만: x-admin-key 헤더 필요) */
export async function PATCH(req: NextRequest, ctx: RouteContext<"/api/events/[id]">) {
  const { id } = await ctx.params;
  const stored = await getStoredEvent(id);
  if (!stored) return Response.json({ error: "약속을 찾을 수 없어요" }, { status: 404 });
  if (!checkAdminKey(stored, req.headers.get("x-admin-key"))) {
    return Response.json({ error: "약속을 만든 사람만 수정할 수 있어요" }, { status: 403 });
  }

  let body: Partial<EventData>;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "잘못된 요청이에요" }, { status: 400 });
  }
  const input = parseEventInput(body);
  if (!input.ok) return Response.json({ error: input.error }, { status: 400 });

  const next = { ...stored, ...input.value };
  await saveEvent(next);

  const valid = new Set<string>();
  for (const d of next.dates) for (const m of timeSlots(next)) valid.add(slotKey(d, m));
  await prunePeople(id, valid);

  return Response.json({ ok: true });
}

/** 약속 삭제 (만든 사람만) */
export async function DELETE(req: NextRequest, ctx: RouteContext<"/api/events/[id]">) {
  const { id } = await ctx.params;
  const stored = await getStoredEvent(id);
  if (!stored) return Response.json({ ok: true });
  if (!checkAdminKey(stored, req.headers.get("x-admin-key"))) {
    return Response.json({ error: "약속을 만든 사람만 삭제할 수 있어요" }, { status: 403 });
  }
  await deleteEvent(id);
  return Response.json({ ok: true });
}
