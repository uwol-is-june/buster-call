import type { EventData } from "./types";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const STEP = 30;

type EventInput = Pick<EventData, "title" | "dates" | "startMin" | "endMin" | "step">;

/** 약속 만들기/수정 요청 검증 */
export function parseEventInput(body: Partial<EventData>): { ok: true; value: EventInput } | { ok: false; error: string } {
  const title = String(body.title ?? "").trim().slice(0, 60);
  const dates = Array.from(new Set((Array.isArray(body.dates) ? body.dates : []).filter((d) => typeof d === "string" && DATE_RE.test(d)))).sort();
  const startMin = Number(body.startMin);
  const endMin = Number(body.endMin);

  if (!title) return { ok: false, error: "약속 이름을 입력해주세요" };
  if (dates.length === 0) return { ok: false, error: "날짜를 하나 이상 골라주세요" };
  if (dates.length > 60) return { ok: false, error: "날짜는 최대 60일까지 고를 수 있어요" };
  if (
    !Number.isInteger(startMin) ||
    !Number.isInteger(endMin) ||
    startMin < 0 ||
    endMin > 24 * 60 ||
    startMin >= endMin ||
    startMin % STEP !== 0 ||
    endMin % STEP !== 0
  ) {
    return { ok: false, error: "시간 범위를 확인해주세요" };
  }
  return { ok: true, value: { title, dates, startMin, endMin, step: STEP } };
}
