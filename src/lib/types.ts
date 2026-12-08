export type EventData = {
  id: string;
  title: string;
  /** YYYY-MM-DD, sorted */
  dates: string[];
  /** minutes from 00:00, inclusive */
  startMin: number;
  /** minutes from 00:00, exclusive */
  endMin: number;
  /** slot length in minutes */
  step: number;
  createdAt: number;
};

export type Person = {
  name: string;
  /** slot keys: `${date}_${minute}` */
  slots: string[];
};

export type EventResponse = {
  event: EventData;
  people: Person[];
};

export const slotKey = (date: string, minute: number) => `${date}_${minute}`;

export function timeSlots(ev: Pick<EventData, "startMin" | "endMin" | "step">) {
  const out: number[] = [];
  for (let m = ev.startMin; m < ev.endMin; m += ev.step) out.push(m);
  return out;
}

export function fmtTime(min: number) {
  const h = Math.floor(min / 60) % 24;
  const m = min % 60;
  const ampm = h < 12 ? "오전" : "오후";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return m === 0 ? `${ampm} ${h12}시` : `${ampm} ${h12}시 ${m}분`;
}

export function fmtTimeShort(min: number) {
  const h = Math.floor(min / 60) % 24;
  const m = min % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

const WEEK = ["일", "월", "화", "수", "목", "금", "토"];

export function parseDate(d: string) {
  const [y, m, day] = d.split("-").map(Number);
  return new Date(y, m - 1, day);
}

export function fmtDate(d: string) {
  const dt = parseDate(d);
  return { md: `${dt.getMonth() + 1}/${dt.getDate()}`, wd: WEEK[dt.getDay()], day: dt.getDay() };
}

export function fmtDateLong(d: string) {
  const dt = parseDate(d);
  return `${dt.getMonth() + 1}월 ${dt.getDate()}일 (${WEEK[dt.getDay()]})`;
}
