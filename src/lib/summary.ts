import type { Activity, Company } from "./types";

// N1 규칙 기반 3줄 요약: AI를 못 쓸 때 쓰는 요약. 기록에 있는 내용만 옮기고 새로 지어내지 않습니다.
// 3줄의 주의점은 아래 단어가 들어간 기록 문장을 최근 것부터 최대 2개 고릅니다.
export const CAUTION_WORDS = [
  "가격", "단가", "할인", "재협상", "결제",
  "인증", "규제", "표기", "성분",
  "클레임", "불량", "반품", "지연", "납기",
];

function sentences(text: string): string[] {
  return text
    .split(/[.!?。\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function cautionSentences(activities: Activity[], max = 2): string[] {
  const found: string[] = [];
  for (const a of activities) {
    // activities는 최신 순
    for (const s of sentences(a.content)) {
      if (CAUTION_WORDS.some((w) => s.includes(w)) && !found.includes(s)) found.push(s);
      if (found.length >= max) return found;
    }
  }
  return found;
}

export function ruleSummary(company: Company, activities: Activity[]): string[] {
  const when = company.daysAgo === 0 ? "오늘" : `${company.daysAgo}일 전`;
  const cautions = cautionSentences(activities);
  const caution =
    cautions.length > 0
      ? cautions.join(" / ")
      : company.caution
        ? `${company.caution} (요약 박스의 주의점)`
        : "기록에 가격·인증·클레임 관련 내용이 없어요";
  return [`지금 ${company.stage} 단계, 마지막 기록 ${when}`, `다음 할 일: ${company.nextAction || "없음"}`, `주의점: ${caution}`];
}
