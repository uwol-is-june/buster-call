import type { NextRequest } from "next/server";
import { randomBytes } from "node:crypto";
import { deletePerson, getEvent, getPerson, hashPw, putPerson } from "@/lib/store";
import { slotKey, timeSlots } from "@/lib/types";

type Body = { name?: string; password?: string; slots?: string[]; action?: "login" | "save" | "delete" };

/**
 * action=login : 이름(+비밀번호)으로 입장. 처음이면 새로 만들고, 있으면 비밀번호 확인 후 내 시간 반환
 * action=save  : 내 시간 저장
 * action=delete: 내 응답 삭제
 */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/events/[id]/me">) {
  const { id } = await ctx.params;
  const event = await getEvent(id);
  if (!event) return Response.json({ error: "약속을 찾을 수 없어요" }, { status: 404 });

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "잘못된 요청이에요" }, { status: 400 });
  }

  const name = String(body.name ?? "").trim().slice(0, 20);
  const password = String(body.password ?? "");
  if (!name) return Response.json({ error: "이름을 입력해주세요" }, { status: 400 });

  const existing = await getPerson(id, name);
  if (existing?.pw && hashPw(password, existing.salt) !== existing.pw) {
    return Response.json({ error: "비밀번호가 맞지 않아요" }, { status: 401 });
  }

  const action = body.action ?? "login";

  if (action === "login") {
    if (existing) return Response.json({ name, slots: existing.slots, isNew: false });
    const salt = randomBytes(8).toString("hex");
    await putPerson(id, { name, slots: [], salt, pw: password ? hashPw(password, salt) : null });
    return Response.json({ name, slots: [], isNew: true });
  }

  if (action === "delete") {
    await deletePerson(id, name);
    return Response.json({ ok: true });
  }

  // save
  const valid = new Set<string>();
  for (const d of event.dates) for (const m of timeSlots(event)) valid.add(slotKey(d, m));
  const slots = Array.from(new Set((body.slots ?? []).filter((s) => valid.has(s))));
  const salt = existing?.salt ?? randomBytes(8).toString("hex");
  const pw = existing ? existing.pw : password ? hashPw(password, salt) : null;
  await putPerson(id, { name, slots, salt, pw });
  return Response.json({ ok: true, slots });
}
