/** 약속 관리 토큰을 브라우저에 보관 (클라이언트 전용) */
const key = (id: string) => `buster-call-admin:${id}`;

export function getAdminKey(id: string) {
  try {
    return localStorage.getItem(key(id));
  } catch {
    return null;
  }
}

export function setAdminKey(id: string, k: string) {
  try {
    localStorage.setItem(key(id), k);
  } catch {}
}

export function clearAdminKey(id: string) {
  try {
    localStorage.removeItem(key(id));
  } catch {}
}

export function adminUrl(id: string, k: string) {
  return `${window.location.origin}/e/${id}?k=${encodeURIComponent(k)}`;
}
