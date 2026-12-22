import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import type { Activity, Company, Stage, Staff } from "./types";

// 가입판 데이터 계층. 읽기는 RLS가 "내 팀 것만" 돌려주고, 쓰기는 모두 데이터베이스 함수로 합니다 (PRD-auth 7-3).

type CompanyRow = {
  id: number;
  name: string;
  product: string;
  owner_id: string;
  previous_owner_id: string | null;
  stage: Stage;
  next_action: string;
  caution: string;
  last_activity_at: string;
  is_new_handover: boolean;
  handed_over_at: string | null;
  next_action_due: string | null;
  buyer_contact: string;
  cert_status: string;
  contact_pref: string;
  buyer_language: string;
  buyer_timezone: string;
};

type ActivityRow = {
  id: number;
  company_id: number;
  author_id: string;
  content: string;
  stage_after: Stage;
  next_action: string;
  next_action_due: string | null;
  created_at: string;
};

const DAY = 86_400_000;
const HANDOVER_DAYS = 7; // N2: 넘겨받고 7일 안에 첫 기록
// 휴대폰·노트북 시계가 서버보다 조금 늦어도 "20일 전"이 "19일 전"으로 보이지 않게 1분 여유를 둡니다.
const CLOCK_SLACK = 60_000;
const daysSince = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime() + CLOCK_SLACK) / DAY);

// 마감일(날짜만)까지 남은 일수. 이 기기의 '오늘' 기준이라 시간대가 달라도 하루씩 밀리지 않습니다.
export function daysUntil(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  const now = new Date();
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / DAY);
}

function toCompany(r: CompanyRow): Company {
  return {
    id: r.id,
    name: r.name,
    product: r.product,
    ownerId: r.owner_id,
    previousOwnerId: r.previous_owner_id,
    stage: r.stage,
    nextAction: r.next_action,
    caution: r.caution,
    daysAgo: Math.max(0, daysSince(r.last_activity_at)),
    isNewHandover: r.is_new_handover,
    handoverDaysLeft: r.handed_over_at
      ? HANDOVER_DAYS - daysSince(r.handed_over_at)
      : null,
    nextActionDue: r.next_action_due,
    dueDaysLeft: r.next_action_due ? daysUntil(r.next_action_due) : null,
    buyerContact: r.buyer_contact ?? "",
    certStatus: r.cert_status ?? "",
    contactPref: r.contact_pref ?? "",
    buyerLanguage: r.buyer_language ?? "",
    buyerTimezone: r.buyer_timezone ?? "",
  };
}

function toActivity(r: ActivityRow): Activity {
  return {
    id: r.id,
    companyId: r.company_id,
    authorId: r.author_id,
    content: r.content,
    stageAfter: r.stage_after,
    nextAction: r.next_action,
    nextActionDue: r.next_action_due,
    createdAt: r.created_at,
  };
}

function db() {
  if (!supabase) throw new Error("데이터베이스 설정이 없어요.");
  return supabase;
}

// 우리 팀 사람들 (관리자 포함)
export async function fetchStaff(): Promise<Staff[]> {
  const { data, error } = await db().from("profiles").select("id, name, role, status").order("created_at");
  if (error) throw error;
  return data as Staff[];
}

export async function fetchCompanies(): Promise<Company[]> {
  const { data, error } = await db().from("companies").select("*").order("id");
  if (error) throw error;
  return (data as CompanyRow[]).map(toCompany);
}

// 다른 팀 고객사는 RLS 때문에 null이 됩니다 (= "찾는 고객사가 없어요")
// client를 넘기면 그 사람의 로그인 정보로 읽습니다 (서버의 AI 요약에서 사용)
export async function fetchCompany(id: number, client: SupabaseClient = db()): Promise<Company | null> {
  const { data, error } = await client.from("companies").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data ? toCompany(data as CompanyRow) : null;
}

export async function fetchActivities(companyId: number, client: SupabaseClient = db()): Promise<Activity[]> {
  const { data, error } = await client
    .from("activities")
    .select("*")
    .eq("company_id", companyId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data as ActivityRow[]).map(toActivity);
}

// 기록 추가 + 고객사 단계·다음 할 일·마지막 기록일 갱신을 한 번에. 작성자는 로그인한 사람(서버가 정함)
export async function addActivity(input: {
  companyId: number;
  content: string;
  stage: Stage;
  nextAction: string;
  due: string | null; // N5 마감일 (선택)
}): Promise<void> {
  const { error } = await db().rpc("add_activity", {
    p_company_id: input.companyId,
    p_content: input.content,
    p_stage: input.stage,
    p_next_action: input.nextAction,
    p_due: input.due,
  });
  if (error) throw error;
}

// 고객사 핵심 정보 고치기 (N6). 담당 직원 또는 팀 관리자만 (DB 함수가 확인)
export async function updateCompanyInfo(
  companyId: number,
  info: { buyerContact: string; certStatus: string; contactPref: string; buyerLanguage: string; buyerTimezone: string },
): Promise<void> {
  const { error } = await db().rpc("update_company_info", {
    p_company_id: companyId,
    p_buyer_contact: info.buyerContact,
    p_cert_status: info.certStatus,
    p_contact_pref: info.contactPref,
    p_buyer_language: info.buyerLanguage,
    p_buyer_timezone: info.buyerTimezone,
  });
  if (error) throw error;
}

export type Handover = { id: number; fromStaffId: string; toStaffId: string; companyCount: number; createdAt: string };

export async function fetchHandovers(): Promise<Handover[]> {
  const { data, error } = await db()
    .from("handovers")
    .select("id, from_staff_id, to_staff_id, company_count, created_at")
    .order("created_at", { ascending: false })
    .limit(5);
  if (error) throw error;
  return (data as { id: number; from_staff_id: string; to_staff_id: string; company_count: number; created_at: string }[]).map(
    (r) => ({ id: r.id, fromStaffId: r.from_staff_id, toStaffId: r.to_staff_id, companyCount: r.company_count, createdAt: r.created_at }),
  );
}

// 담당자 변경·재배정 (관리자만, DB 함수 transfer_companies)
export async function transferCompanies(companyIds: number[], fromStaffId: string, toStaffId: string): Promise<number> {
  const { data, error } = await db().rpc("transfer_companies", {
    p_company_ids: companyIds,
    p_from_staff_id: fromStaffId,
    p_to_staff_id: toStaffId,
  });
  if (error) throw error;
  return data as number;
}

// 고객사 추가 (관리자만)
export async function addCompany(input: {
  name: string;
  product: string;
  stage: Stage;
  ownerId: string;
  nextAction: string;
  caution: string;
}): Promise<number> {
  const { data, error } = await db().rpc("add_company", {
    p_name: input.name,
    p_product: input.product,
    p_stage: input.stage,
    p_owner_id: input.ownerId,
    p_next_action: input.nextAction,
    p_caution: input.caution,
  });
  if (error) throw error;
  return data as number;
}

// 직원 '퇴사 예정' 표시 (관리자만)
export async function setStaffStatus(staffId: string, status: "active" | "leaving"): Promise<void> {
  const { error } = await db().rpc("set_staff_status", { p_staff_id: staffId, p_status: status });
  if (error) throw error;
}

// 초대 코드 새로 만들기 (관리자만). 예전 코드는 바로 못 쓰게 됩니다.
export async function regenerateInviteCode(): Promise<string> {
  const { data, error } = await db().rpc("regenerate_invite_code");
  if (error) throw error;
  return data as string;
}

// 샘플 고객사 넣기. replace=true면 우리 팀 데이터만 지우고 다시 넣습니다.
export async function seedTeamSample(replace: boolean): Promise<number> {
  const { data, error } = await db().rpc("seed_team_sample", { p_replace: replace });
  if (error) throw error;
  return data as number;
}

// N9 월간 실적 집계용: 우리 팀 기록과 담당자 변경 기록 전체 (RLS가 우리 팀 것만 돌려줌).
// 시제품 규모(팀당 수십~수백 건)라 한 번에 읽어서 화면에서 셉니다.
export type ReportActivity = { companyId: number; authorId: string; stage: Stage; createdAt: string };
export type ReportHandover = { createdAt: string; companyCount: number };

export async function fetchReportData(): Promise<{ activities: ReportActivity[]; handovers: ReportHandover[] }> {
  const [a, h] = await Promise.all([
    db().from("activities").select("company_id, author_id, stage_after, created_at").order("created_at"),
    db().from("handovers").select("created_at, company_count").order("created_at"),
  ]);
  if (a.error) throw a.error;
  if (h.error) throw h.error;
  return {
    activities: (a.data as { company_id: number; author_id: string; stage_after: Stage; created_at: string }[]).map((r) => ({
      companyId: r.company_id,
      authorId: r.author_id,
      stage: r.stage_after,
      createdAt: r.created_at,
    })),
    handovers: (h.data as { created_at: string; company_count: number }[]).map((r) => ({
      createdAt: r.created_at,
      companyCount: r.company_count,
    })),
  };
}
