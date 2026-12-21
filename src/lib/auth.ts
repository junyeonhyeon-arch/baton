"use client";

import { useSyncExternalStore } from "react";
import type { AuthError, Session } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import type { MsgKey } from "./i18n/ko";

// 로그인 상태 (가입판). Supabase Auth가 브라우저에 저장한 세션을 읽고, 바뀔 때마다 화면에 알립니다.
// undefined = 아직 확인 중, null = 로그인 안 함
let current: Session | null | undefined = undefined;
const listeners = new Set<() => void>();
let started = false;

function start() {
  if (started || !supabase) return;
  started = true;
  supabase.auth.getSession().then(({ data }) => {
    current = data.session;
    listeners.forEach((l) => l());
  });
  supabase.auth.onAuthStateChange((_event, session) => {
    current = session;
    listeners.forEach((l) => l());
  });
}

function subscribe(listener: () => void) {
  start();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useSession(): Session | null | undefined {
  return useSyncExternalStore(
    subscribe,
    () => (supabase ? current : null),
    () => undefined,
  );
}

function db() {
  if (!supabase) throw new Error("데이터베이스 설정이 없어요.");
  return supabase;
}

export async function signIn(email: string, password: string) {
  const { error } = await db().auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw error;
}

// 가입. 이름은 계정 정보(user_metadata)에도 남깁니다. 팀 만들기·합류는 가입 직후 team.ts의 함수로 합니다.
export async function signUp(email: string, password: string, name: string) {
  const { data, error } = await db().auth.signUp({
    email: email.trim(),
    password,
    options: { data: { name: name.trim() } },
  });
  if (error) throw error;
  // 메일 인증이 켜져 있으면 세션 없이 돌아옵니다.
  if (!data.session) throw Object.assign(new Error("email_confirmation_required"), { code: "email_confirmation_required" });
  return data.session;
}

export async function signOut() {
  await db().auth.signOut();
}

// Supabase 오류를 화면 문구 키로 바꿉니다 (PRD-auth 6장). 화면에서 t(키)로 고른 언어의 문장이 됩니다.
export function authMessage(e: unknown): MsgKey {
  const err = e as AuthError & { code?: string; message?: string };
  // 데이터베이스 함수가 보낸 오류는 message에 담겨 옵니다.
  const code = ["invalid_invite_code", "already_in_team", "manager_only"].includes(err?.message ?? "") ? err.message : err?.code;
  switch (code) {
    case "invalid_invite_code":
      return "err_invalidCode";
    case "already_in_team":
      return "err_alreadyInTeam";
    case "manager_only":
      return "err_managerOnly";
    case "invalid_credentials":
      return "err_credentials";
    case "user_already_exists":
    case "email_exists":
      return "err_emailExists";
    case "weak_password":
      return "err_weakPassword";
    case "email_address_invalid":
    case "validation_failed":
      return "err_email";
    case "email_confirmation_required":
    case "email_not_confirmed":
      return "err_emailConfirm";
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return "err_rateLimit";
    default:
      return "err_network";
  }
}
