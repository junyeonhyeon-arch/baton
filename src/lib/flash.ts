// 다음 화면에 한 번만 보여 줄 안내 문구 (예: 직원이 /admin에 들어왔다가 /my로 돌아갔을 때)
const KEY = "baton.flash";

export function setFlash(text: string) {
  window.sessionStorage.setItem(KEY, text);
}

export function peekFlash(): string | null {
  return typeof window === "undefined" ? null : window.sessionStorage.getItem(KEY);
}

export function clearFlash() {
  window.sessionStorage.removeItem(KEY);
}
