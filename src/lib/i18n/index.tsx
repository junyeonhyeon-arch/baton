"use client";

import { Fragment, useEffect, useSyncExternalStore, type ReactNode } from "react";
import { ko, type MsgKey, type Messages } from "./ko";
import { en } from "./en";
import { zh } from "./zh";
import { ja } from "./ja";
import { vi } from "./vi";
import { id } from "./id";
import { th } from "./th";
import { es } from "./es";
import { pt } from "./pt";
import { fr } from "./fr";
import { de } from "./de";
import { ru } from "./ru";
import { ar } from "./ar";
import type { Stage } from "../types";

// 화면 언어 선택 (PRD-auth N4). 기본은 한국어, 고른 언어는 이 브라우저에 기억합니다.
// 번역하는 것: 버튼·메뉴·안내·오류 문구. 직원이 입력한 기록·고객사 이름은 번역하지 않습니다.

export type Lang = "ko" | "en" | "zh" | "ja" | "vi" | "id" | "th" | "es" | "pt" | "fr" | "de" | "ru" | "ar";

export const LANGS: { code: Lang; label: string; locale: string; dir: "ltr" | "rtl" }[] = [
  { code: "ko", label: "한국어", locale: "ko-KR", dir: "ltr" },
  { code: "en", label: "English", locale: "en", dir: "ltr" },
  { code: "zh", label: "中文(简体)", locale: "zh-CN", dir: "ltr" },
  { code: "ja", label: "日本語", locale: "ja-JP", dir: "ltr" },
  { code: "vi", label: "Tiếng Việt", locale: "vi-VN", dir: "ltr" },
  { code: "id", label: "Bahasa Indonesia", locale: "id-ID", dir: "ltr" },
  { code: "th", label: "ไทย", locale: "th-TH", dir: "ltr" },
  { code: "es", label: "Español", locale: "es", dir: "ltr" },
  { code: "pt", label: "Português", locale: "pt-BR", dir: "ltr" },
  { code: "fr", label: "Français", locale: "fr-FR", dir: "ltr" },
  { code: "de", label: "Deutsch", locale: "de-DE", dir: "ltr" },
  { code: "ru", label: "Русский", locale: "ru-RU", dir: "ltr" },
  { code: "ar", label: "العربية", locale: "ar-u-nu-latn", dir: "rtl" },
];

const DICTS: Record<Lang, Messages> = { ko, en, zh, ja, vi, id, th, es, pt, fr, de, ru, ar };

const KEY = "baton.lang";
const listeners = new Set<() => void>();

function read(): Lang {
  const v = window.localStorage.getItem(KEY);
  return LANGS.some((l) => l.code === v) ? (v as Lang) : "ko";
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => e.key === KEY && listener();
  window.addEventListener("storage", onStorage); // 다른 탭에서 바꿔도 따라감
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function setLang(lang: Lang) {
  window.localStorage.setItem(KEY, lang);
  listeners.forEach((l) => l());
}

export function useLang(): Lang {
  return useSyncExternalStore(subscribe, read, () => "ko");
}

function fill(template: string, vars?: Record<string, string | number>) {
  return vars ? template.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : template;
}

const STAGE_KEY: Record<Stage, MsgKey> = {
  상담: "stage_consult",
  샘플: "stage_sample",
  견적: "stage_quote",
  계약: "stage_contract",
};

export type T = ReturnType<typeof makeT>;

function makeT(lang: Lang) {
  const dict = DICTS[lang];
  const info = LANGS.find((l) => l.code === lang)!;
  const t = (key: MsgKey, vars?: Record<string, string | number>) => fill(dict[key] ?? ko[key], vars);
  return Object.assign(t, {
    lang,
    locale: info.locale,
    dir: info.dir,
    // 키일 수도, 이미 만들어진 문장일 수도 있는 값(예: 저장해 둔 오류)
    any: (s: string) => (s in ko ? t(s as MsgKey) : s),
    stage: (s: Stage) => t(STAGE_KEY[s]),
    ago: (days: number) => (days === 0 ? t("today") : t("daysAgo", { n: days })),
    date: (iso: string) => new Date(iso).toLocaleDateString(info.locale, { month: "short", day: "numeric" }),
    time: (iso: string) => new Date(iso).toLocaleTimeString(info.locale, { hour: "2-digit", minute: "2-digit" }),
    // 날짜만 있는 값(YYYY-MM-DD, 마감일). 이 기기 시간대의 그날로 읽어 하루 밀리지 않게 합니다.
    day: (ymd: string) => new Date(`${ymd}T00:00:00`).toLocaleDateString(info.locale, { month: "short", day: "numeric" }),
    // 마감까지 남은 일수 → "마감까지 3일 / 오늘 마감 / 마감 2일 지남" (N5)
    due: (daysLeft: number) =>
      daysLeft > 0 ? t("due_left", { n: daysLeft }) : daysLeft === 0 ? t("due_today") : t("due_late", { n: -daysLeft }),
  });
}

const cache = new Map<Lang, T>();
export function useT(): T {
  const lang = useLang();
  if (!cache.has(lang)) cache.set(lang, makeT(lang));
  return cache.get(lang)!;
}

// 문장 안의 {이름} 자리에 굵은 글씨 같은 화면 요소를 넣을 때 씁니다.
export function Tx({ k, vars }: { k: MsgKey; vars: Record<string, ReactNode> }) {
  const t = useT();
  const parts = t(k).split(/(\{\w+\})/);
  return (
    <>
      {parts.map((p, i) => {
        const m = p.match(/^\{(\w+)\}$/);
        return <Fragment key={i}>{m && m[1] in vars ? vars[m[1]] : p}</Fragment>;
      })}
    </>
  );
}

// <html lang dir>과 탭 제목을 고른 언어에 맞춥니다.
export function LangSync() {
  const t = useT();
  useEffect(() => {
    document.documentElement.lang = t.lang;
    document.documentElement.dir = t.dir;
    // Next.js가 페이지를 옮길 때 한국어 metadata 제목을 다시 넣으므로, 바뀌면 고른 언어로 되돌립니다.
    const title = t("docTitle");
    const apply = () => {
      if (document.title !== title) document.title = title;
    };
    apply();
    const obs = new MutationObserver(apply);
    obs.observe(document.head, { subtree: true, childList: true, characterData: true });
    return () => obs.disconnect();
  }, [t]);
  return null;
}

// 헤더의 언어 버튼: 지구본 + 언어 코드만 보이고, 누르면 기기의 기본 선택 창이 열립니다.
export function LangPicker() {
  const t = useT();
  return (
    <label className="relative flex shrink-0 cursor-pointer items-center gap-0.5 rounded-lg border border-navy-100 px-2 py-1.5 text-xs text-navy-700 hover:bg-navy-50">
      <span aria-hidden>🌐</span>
      <span className="font-medium uppercase">{t.lang}</span>
      <select
        value={t.lang}
        onChange={(e) => setLang(e.target.value as Lang)}
        aria-label={t("language")}
        className="absolute inset-0 cursor-pointer opacity-0"
      >
        {LANGS.map((l) => (
          <option key={l.code} value={l.code}>
            {l.label}
          </option>
        ))}
      </select>
    </label>
  );
}
