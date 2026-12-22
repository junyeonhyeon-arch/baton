export type Role = "staff" | "manager";
export type Stage = "상담" | "샘플" | "견적" | "계약";
export type Signal = "red" | "yellow" | "green";

export const STAGES: Stage[] = ["상담", "샘플", "견적", "계약"];

// 가입판: 사람 id는 로그인 계정 id(uuid 문자열)입니다.
export type Staff = {
  id: string;
  name: string;
  role: Role;
  status: "active" | "leaving";
};

export type Company = {
  id: number;
  name: string;
  product: string;
  ownerId: string;
  previousOwnerId: string | null;
  stage: Stage;
  nextAction: string;
  caution: string;
  daysAgo: number;
  isNewHandover: boolean;
  handoverDaysLeft: number | null; // 넘겨받은 뒤 첫 기록까지 남은 일수 (N2)
  nextActionDue: string | null; // 다음 할 일 마감일 YYYY-MM-DD (N5)
  dueDaysLeft: number | null; // 오늘 기준 마감까지 남은 일수, 지났으면 음수 (N5)
  // 고객사 핵심 정보 (N6)
  buyerContact: string;
  certStatus: string;
  contactPref: string;
  buyerLanguage: string;
  buyerTimezone: string; // 바이어 시간대, 예: Asia/Ho_Chi_Minh (N8)
};

export type Activity = {
  id: number;
  companyId: number;
  authorId: string;
  content: string;
  stageAfter: Stage;
  nextAction: string;
  nextActionDue: string | null;
  createdAt: string;
};

// 신호등: 7일 이내 초록, 8~14일 노랑, 15일 이상 빨강 (PRD 7-2)
export function signalOf(daysAgo: number): Signal {
  if (daysAgo <= 7) return "green";
  if (daysAgo <= 14) return "yellow";
  return "red";
}

export const SIGNAL_EMOJI: Record<Signal, string> = { red: "🔴", yellow: "🟡", green: "🟢" };
export const SIGNAL_ORDER: Record<Signal, number> = { red: 0, yellow: 1, green: 2 };
