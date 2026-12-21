"use client";

import { useSyncExternalStore } from "react";
import type { AuthError, Session } from "@supabase/supabase-js";
import { supabase } from "./supabase";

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

// Supabase 오류를 화면 문구로 바꿉니다 (PRD-auth 6장).
export function authMessage(e: unknown): string {
  const err = e as AuthError & { code?: string; message?: string };
  // 데이터베이스 함수가 보낸 오류는 message에 담겨 옵니다.
  const code = ["invalid_invite_code", "already_in_team", "manager_only"].includes(err?.message ?? "") ? err.message : err?.code;
  switch (code) {
    case "invalid_invite_code":
      return "초대 코드를 다시 확인해 주세요.";
    case "already_in_team":
      return "이미 팀에 들어가 있어요. 새로고침해 주세요.";
    case "manager_only":
      return "관리자만 할 수 있어요.";
    case "invalid_credentials":
      return "이메일 또는 비밀번호가 맞지 않아요.";
    case "user_already_exists":
    case "email_exists":
      return "이미 가입된 이메일이에요. 로그인해 주세요.";
    case "weak_password":
      return "비밀번호는 6자 이상으로 정해 주세요.";
    case "email_address_invalid":
    case "validation_failed":
      return "이메일 주소를 다시 확인해 주세요.";
    case "email_confirmation_required":
    case "email_not_confirmed":
      return "메일 인증이 켜져 있어 바로 들어갈 수 없어요. 관리자에게 문의해 주세요.";
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return "요청이 너무 많아요. 잠시 후 다시 시도해 주세요.";
    default:
      return "연결이 불안정해요. 잠시 후 다시 시도해 주세요.";
  }
}
