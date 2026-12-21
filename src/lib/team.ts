"use client";

import { useEffect, useSyncExternalStore } from "react";
import { supabase } from "./supabase";

// 가입판: 로그인한 사람의 팀·역할 (PRD-auth 7장)
export type Role = "manager" | "staff";
export type Profile = { id: string; name: string; role: Role; status: "active" | "leaving"; teamId: number; teamName: string };
export type Member = { id: string; name: string; role: Role; status: "active" | "leaving" };

function db() {
  if (!supabase) throw new Error("데이터베이스 설정이 없어요.");
  return supabase;
}

// 팀이 아직 없으면 null (가입은 됐지만 팀 연결 전)
export async function fetchMyProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await db()
    .from("profiles")
    .select("id, name, role, status, team_id, teams(name)")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const team = data.teams as unknown as { name: string } | null;
  return { id: data.id, name: data.name, role: data.role, status: data.status, teamId: data.team_id, teamName: team?.name ?? "" };
}

export async function fetchMembers(): Promise<Member[]> {
  const { data, error } = await db().from("profiles").select("id, name, role, status").order("created_at");
  if (error) throw error;
  return data as Member[];
}

export async function createTeam(name: string, teamName: string): Promise<string> {
  const { data, error } = await db().rpc("create_team", { p_name: name.trim(), p_team_name: teamName.trim() });
  if (error) throw error;
  return data as string;
}

export async function joinTeam(name: string, code: string): Promise<string> {
  const { data, error } = await db().rpc("join_team", { p_name: name.trim(), p_invite_code: code.trim().toUpperCase() });
  if (error) throw error;
  return data as string;
}

export async function checkInviteCode(code: string): Promise<boolean> {
  const { data, error } = await db().rpc("check_invite_code", { p_invite_code: code.trim().toUpperCase() });
  if (error) throw error;
  return data === true;
}

export async function getInviteCode(): Promise<string> {
  const { data, error } = await db().rpc("get_invite_code");
  if (error) throw error;
  return data as string;
}

// ---- 화면 여러 곳(헤더·첫 화면)이 같은 프로필을 함께 쓰도록 작은 저장소 ----

type ProfileState = { userId: string | null; profile: Profile | null | undefined; error: string | null };
let state: ProfileState = { userId: null, profile: undefined, error: null };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export async function refreshProfile(userId: string | null) {
  if (!userId) {
    state = { userId: null, profile: undefined, error: null };
    return emit();
  }
  if (state.userId !== userId) {
    state = { userId, profile: undefined, error: null };
    emit();
  }
  try {
    const profile = await fetchMyProfile(userId);
    state = { userId, profile, error: null };
  } catch (e) {
    console.error(e);
    state = { userId, profile: state.profile, error: "팀 정보를 불러오지 못했어요." };
  }
  emit();
}

// undefined = 확인 중, null = 아직 팀 없음
export function useMyProfile(userId: string | null | undefined) {
  const snap = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
  useEffect(() => {
    if (userId === undefined) return;
    if (userId !== state.userId) refreshProfile(userId);
  }, [userId]);
  const current = snap.userId === (userId ?? null);
  return {
    profile: current ? snap.profile : undefined,
    error: current ? snap.error : null,
    refresh: () => refreshProfile(userId ?? null),
  };
}
