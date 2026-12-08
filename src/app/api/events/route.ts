import { newAdminKey, newId, saveEvent } from "@/lib/store";
import type { EventData } from "@/lib/types";
import { parseEventInput } from "@/lib/validate";

export async function POST(req: Request) {
  let body: Partial<EventData>;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "잘못된 요청이에요" }, { status: 400 });
  }

  const input = parseEventInput(body);
  if (!input.ok) return Response.json({ error: input.error }, { status: 400 });

  const admin = newAdminKey();
  const ev: EventData = { id: newId(), ...input.value, createdAt: Date.now() };
  await saveEvent({ ...ev, adminHash: admin.hash });
  return Response.json({ id: ev.id, adminKey: admin.key });
}
