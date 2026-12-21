import { isOffline, supabase } from "./supabase";
import { ACTIVITIES, COMPANIES, STAFF } from "./sample";
import type { Activity, Company, Stage, Staff } from "./types";

type CompanyRow = {
  id: number;
  name: string;
  product: string;
  owner_id: number;
  previous_owner_id: number | null;
  stage: Stage;
  next_action: string;
  caution: string;
  last_activity_at: string;
  is_new_handover: boolean;
  handed_over_at: string | null;
};

type ActivityRow = {
  id: number;
  company_id: number;
  author_id: number;
  content: string;
  stage_after: Stage;
  next_action: string;
  created_at: string;
};

const DAY = 86_400_000;
const HANDOVER_DAYS = 7; // N2: 넘겨받고 7일 안에 첫 기록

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
    daysAgo: Math.max(0, Math.floor((Date.now() - new Date(r.last_activity_at).getTime()) / DAY)),
    isNewHandover: r.is_new_handover,
    handoverDaysLeft: r.handed_over_at
      ? HANDOVER_DAYS - Math.floor((Date.now() - new Date(r.handed_over_at).getTime()) / DAY)
      : null,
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
    createdAt: r.created_at,
  };
}

function db() {
  if (!supabase) throw new Error("오프라인 모드에서는 저장할 수 없어요.");
  return supabase;
}

export async function fetchStaff(): Promise<Staff[]> {
  if (isOffline) return STAFF;
  const { data, error } = await db().from("staff").select("id, name, role, status").order("id");
  if (error) throw error;
  return data as Staff[];
}

export async function fetchCompanies(): Promise<Company[]> {
  if (isOffline) return COMPANIES;
  const { data, error } = await db().from("companies").select("*").order("id");
  if (error) throw error;
  return (data as CompanyRow[]).map(toCompany);
}

export async function fetchCompany(id: number): Promise<Company | null> {
  if (isOffline) return COMPANIES.find((c) => c.id === id) ?? null;
  const { data, error } = await db().from("companies").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data ? toCompany(data as CompanyRow) : null;
}

export async function fetchActivities(companyId: number): Promise<Activity[]> {
  if (isOffline) return ACTIVITIES.filter((a) => a.companyId === companyId).reverse();
  const { data, error } = await db()
    .from("activities")
    .select("*")
    .eq("company_id", companyId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data as ActivityRow[]).map(toActivity);
}

// 기록 추가 + 고객사 단계·다음 할 일·마지막 기록일 갱신을 한 번에 (DB 함수 add_activity)
export async function addActivity(input: {
  companyId: number;
  authorId: number;
  content: string;
  stage: Stage;
  nextAction: string;
}): Promise<void> {
  const { error } = await db().rpc("add_activity", {
    p_company_id: input.companyId,
    p_author_id: input.authorId,
    p_content: input.content,
    p_stage: input.stage,
    p_next_action: input.nextAction,
  });
  if (error) throw error;
}

export type Handover = { id: number; fromStaffId: number; toStaffId: number; companyCount: number; createdAt: string };

export async function fetchHandovers(): Promise<Handover[]> {
  if (isOffline) return [];
  const { data, error } = await db()
    .from("handovers")
    .select("id, from_staff_id, to_staff_id, company_count, created_at")
    .order("created_at", { ascending: false })
    .limit(5);
  if (error) throw error;
  return (data as { id: number; from_staff_id: number; to_staff_id: number; company_count: number; created_at: string }[]).map(
    (r) => ({ id: r.id, fromStaffId: r.from_staff_id, toStaffId: r.to_staff_id, companyCount: r.company_count, createdAt: r.created_at }),
  );
}

// 담당자 변경·재배정: 고른 고객사의 담당자를 바꾸고 인수인계 기록을 남김 (DB 함수 transfer_companies)
export async function transferCompanies(companyIds: number[], fromStaffId: number, toStaffId: number): Promise<number> {
  const { data, error } = await db().rpc("transfer_companies", {
    p_company_ids: companyIds,
    p_from_staff_id: fromStaffId,
    p_to_staff_id: toStaffId,
  });
  if (error) throw error;
  return data as number;
}

// 시연 데이터 초기화 (DB 함수 reset_demo)
export async function resetDemo(): Promise<void> {
  const { error } = await db().rpc("reset_demo");
  if (error) throw error;
}
