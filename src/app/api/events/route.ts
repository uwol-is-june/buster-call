import { newId, saveEvent } from "@/lib/store";
import type { EventData } from "@/lib/types";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export async function POST(req: Request) {
  let body: Partial<EventData>;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "잘못된 요청이에요" }, { status: 400 });
  }

  const title = String(body.title ?? "").trim().slice(0, 60);
  const dates = Array.from(new Set((body.dates ?? []).filter((d) => DATE_RE.test(d)))).sort();
  const startMin = Number(body.startMin);
  const endMin = Number(body.endMin);
  const step = 30;

  if (!title) return Response.json({ error: "약속 이름을 입력해주세요" }, { status: 400 });
  if (dates.length === 0) return Response.json({ error: "날짜를 하나 이상 골라주세요" }, { status: 400 });
  if (dates.length > 60) return Response.json({ error: "날짜는 최대 60일까지 고를 수 있어요" }, { status: 400 });
  if (
    !Number.isInteger(startMin) ||
    !Number.isInteger(endMin) ||
    startMin < 0 ||
    endMin > 24 * 60 ||
    startMin >= endMin ||
    startMin % step !== 0 ||
    endMin % step !== 0
  ) {
    return Response.json({ error: "시간 범위를 확인해주세요" }, { status: 400 });
  }

  const ev: EventData = { id: newId(), title, dates, startMin, endMin, step, createdAt: Date.now() };
  await saveEvent(ev);
  return Response.json({ id: ev.id });
}
