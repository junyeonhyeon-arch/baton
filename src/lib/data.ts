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
