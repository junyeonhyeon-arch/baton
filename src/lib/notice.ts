import type { Company, Stage } from "./types";

// N7 담당자 변경 안내문. 받는 사람은 수출기업(한국 기업)이라 기본은 한국어, 영어도 고를 수 있습니다.
// AI 없이 틀에 맞춰 만들고, 정보가 빈 문장은 통째로 빼서(null) 어색한 문장이 나오지 않게 합니다.
// 기관 이름·로고는 넣지 않고 팀 이름만 씁니다 (PRD-auth N7).
export type NoticeLang = "ko" | "en";

const STAGE_EN: Record<Stage, string> = { 상담: "consulting", 샘플: "sample", 견적: "quotation", 계약: "contract" };

function dayText(ymd: string, lang: NoticeLang) {
  return new Date(`${ymd}T00:00:00`).toLocaleDateString(lang === "ko" ? "ko-KR" : "en-US", { month: "long", day: "numeric" });
}

export function buildNotice(
  lang: NoticeLang,
  p: { company: Company; teamName: string; newOwner: string; prevOwner: string },
): string {
  const { company: c, teamName, newOwner, prevOwner } = p;
  // 이미 지난 마감일은 안내문에 쓰지 않습니다 ("지난 날짜까지 하겠다"는 문장이 되므로)
  const due = c.nextAction && c.nextActionDue && (c.dueDaysLeft ?? -1) >= 0 ? dayText(c.nextActionDue, lang) : "";

  if (lang === "en") {
    return [
      `Dear ${c.name} team,`,
      "",
      `This is ${newOwner}${teamName ? ` from ${teamName}` : ""}.`,
      `I am taking over the support that ${prevOwner} has been providing to you.`,
      c.nextAction
        ? `We are currently at the ${STAGE_EN[c.stage]} stage, and my next step is: ${c.nextAction}${due ? ` (by ${due})` : ""}.`
        : `We are currently at the ${STAGE_EN[c.stage]} stage.`,
      "I have received the full history of our consultations, so there is no need to explain anything again.",
      c.contactPref ? `I will keep reaching you the way you prefer (${c.contactPref}).` : null,
      "Please feel free to contact me anytime.",
      "",
      "Best regards,",
      newOwner,
    ]
      .filter((l) => l !== null)
      .join("\n");
  }

  return [
    `안녕하세요, ${c.name} 담당자님.`,
    "",
    `${teamName ? `${teamName} ` : ""}${newOwner}입니다.`,
    `그동안 ${prevOwner} 님이 맡아 온 지원 업무를 이제 제가 이어서 맡게 되었습니다.`,
    c.nextAction
      ? `현재 '${c.stage}' 단계이며, 다음으로 '${c.nextAction}' 건을 ${due ? `${due}까지 ` : ""}진행하겠습니다.`
      : `현재 '${c.stage}' 단계까지 진행된 내용으로 이어받았습니다.`,
    "지금까지의 상담 기록은 모두 넘겨받았으니, 같은 설명을 다시 하지 않으셔도 됩니다.",
    c.contactPref ? `연락은 앞으로도 편하신 방법(${c.contactPref})으로 드리겠습니다.` : null,
    "궁금하신 점은 언제든 편하게 연락 주세요.",
    "",
    "감사합니다.",
    `${newOwner} 드림`,
  ]
    .filter((l) => l !== null)
    .join("\n");
}
