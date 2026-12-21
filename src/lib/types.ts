export type Role = "staff" | "manager";
export type Stage = "상담" | "샘플" | "견적" | "계약";
export type Signal = "red" | "yellow" | "green";

export const STAGES: Stage[] = ["상담", "샘플", "견적", "계약"];

export type Staff = {
  id: number;
  name: string;
  role: Role;
  status: "active" | "leaving";
};

export type Company = {
  id: number;
  name: string;
  product: string;
  ownerId: number;
  previousOwnerId: number | null;
  stage: Stage;
  nextAction: string;
  caution: string;
  daysAgo: number;
  isNewHandover: boolean;
  handoverDaysLeft: number | null; // 넘겨받은 뒤 첫 기록까지 남은 일수 (N2)
};

export type Activity = {
  id: number;
  companyId: number;
  authorId: number;
  content: string;
  stageAfter: Stage;
  nextAction: string;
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
