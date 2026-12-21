"use client";

import { useSyncExternalStore } from "react";

// 가짜 로그인: 고른 사용자 id를 브라우저에 기억합니다 (PRD F1).
const KEY = "baton.currentUserId";
const EVENT = "baton:user-change";

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function read(): number | null {
  const v = window.localStorage.getItem(KEY);
  return v ? Number(v) : null;
}

export function useCurrentUserId(): number | null {
  return useSyncExternalStore(subscribe, read, () => null);
}

export function setCurrentUserId(id: number | null) {
  if (id === null) window.localStorage.removeItem(KEY);
  else window.localStorage.setItem(KEY, String(id));
  window.dispatchEvent(new Event(EVENT));
}
