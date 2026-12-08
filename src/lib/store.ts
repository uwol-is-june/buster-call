import { Redis } from "@upstash/redis";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { EventData, Person } from "./types";

type StoredPerson = { name: string; slots: string[]; pw: string | null; salt: string };
/** 서버에만 저장하는 약속 데이터 (adminHash는 클라이언트에 내려주지 않음) */
type StoredEvent = EventData & { adminHash?: string };

const TTL = 60 * 60 * 24 * 30; // 마지막 응답 후 30일 보관

const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const redis = url && token ? new Redis({ url, token }) : null;

// 로컬 개발용 메모리 저장소 (Redis 환경변수가 없을 때)
const g = globalThis as unknown as { __bcMem?: Map<string, unknown> };
const mem = (g.__bcMem ??= new Map<string, unknown>());

if (!redis && process.env.VERCEL) {
  console.warn("[buster-call] Redis 환경변수가 없어 메모리 저장소를 사용합니다. 데이터가 유지되지 않습니다.");
}

const eKey = (id: string) => `bc:event:${id}`;
const pKey = (id: string) => `bc:people:${id}`;

export function newId() {
  const chars = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(8);
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

export function hashPw(pw: string, salt: string) {
  return createHash("sha256").update(`${salt}:${pw}`).digest("hex");
}

/** 관리 토큰 발급: 원문은 만든 사람에게만 주고, 서버에는 해시만 저장 */
export function newAdminKey() {
  const key = randomBytes(16).toString("base64url");
  return { key, hash: hashAdminKey(key) };
}

function hashAdminKey(key: string) {
  return createHash("sha256").update(`admin:${key}`).digest("hex");
}

export function checkAdminKey(ev: StoredEvent, key: string | null) {
  if (!ev.adminHash || !key) return false;
  const a = Buffer.from(hashAdminKey(key), "hex");
  const b = Buffer.from(ev.adminHash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function saveEvent(ev: StoredEvent) {
  if (redis) {
    await redis.set(eKey(ev.id), ev, { ex: TTL });
    await redis.expire(pKey(ev.id), TTL);
  } else {
    mem.set(eKey(ev.id), ev);
  }
}

export async function getStoredEvent(id: string): Promise<StoredEvent | null> {
  if (redis) return (await redis.get<StoredEvent>(eKey(id))) ?? null;
  return (mem.get(eKey(id)) as StoredEvent) ?? null;
}

export async function getEvent(id: string): Promise<EventData | null> {
  const ev = await getStoredEvent(id);
  if (!ev) return null;
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- adminHash는 응답에서 제외
  const { adminHash, ...pub } = ev;
  return pub;
}

export async function deleteEvent(id: string) {
  if (redis) await redis.del(eKey(id), pKey(id));
  else {
    mem.delete(eKey(id));
    mem.delete(pKey(id));
  }
}

/** 약속 날짜/시간이 바뀌었을 때, 더 이상 없는 칸에 칠한 응답을 정리 */
export async function prunePeople(id: string, valid: Set<string>) {
  const raw = await getPeopleRaw(id);
  for (const p of Object.values(raw)) {
    const slots = p.slots.filter((s) => valid.has(s));
    if (slots.length !== p.slots.length) await putPerson(id, { ...p, slots });
  }
}

async function getPeopleRaw(id: string): Promise<Record<string, StoredPerson>> {
  if (redis) {
    const all = await redis.hgetall<Record<string, StoredPerson>>(pKey(id));
    return all ?? {};
  }
  return (mem.get(pKey(id)) as Record<string, StoredPerson>) ?? {};
}

export async function getPeople(id: string): Promise<Person[]> {
  const raw = await getPeopleRaw(id);
  return Object.values(raw)
    .map((p) => ({ name: p.name, slots: p.slots }))
    .sort((a, b) => a.name.localeCompare(b.name, "ko"));
}

export async function getPerson(id: string, name: string): Promise<StoredPerson | null> {
  if (redis) return (await redis.hget<StoredPerson>(pKey(id), name)) ?? null;
  return (await getPeopleRaw(id))[name] ?? null;
}

export async function putPerson(id: string, p: StoredPerson) {
  if (redis) {
    await redis.hset(pKey(id), { [p.name]: p });
    await redis.expire(pKey(id), TTL);
    await redis.expire(eKey(id), TTL);
  } else {
    const raw = await getPeopleRaw(id);
    raw[p.name] = p;
    mem.set(pKey(id), raw);
  }
}

export async function deletePerson(id: string, name: string) {
  if (redis) await redis.hdel(pKey(id), name);
  else {
    const raw = await getPeopleRaw(id);
    delete raw[name];
    mem.set(pKey(id), raw);
  }
}

export type { StoredPerson, StoredEvent };
