import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@supabase/supabase-js";
import { fetchActivities, fetchCompany } from "@/lib/data";

// N1 AI 3줄 요약 (서버에서만 실행)
// - API 키는 서버 환경변수 ANTHROPIC_API_KEY에만 둡니다. 브라우저로는 절대 보내지 않습니다.
// - 키가 없거나 호출이 실패하면 { ok: false }를 돌려주고, 화면이 규칙 기반 요약(최근 기록 3개)을 대신 보여 줍니다.
// - 브라우저가 보낸 글이 아니라 고객사 번호만 받아서, 기록은 서버가 데이터베이스에서 직접 읽습니다.
// - 가입판: 로그인한 사람의 토큰으로 읽기 때문에, 데이터베이스 규칙(RLS)상 다른 팀 고객사는 "없음"이 됩니다.
//   로그인 확인을 API 키 확인보다 먼저 해서, 로그인하지 않은 요청은 항상 거절합니다.

const SYSTEM = `당신은 해외 지사화 사업의 고객사 인수인계를 돕는 도우미입니다.
고객사 정보와 상담 기록을 읽고, 새 담당자가 30초 안에 상황을 파악하도록 정확히 3줄을 씁니다. 답의 언어는 요청 끝에 적힌 언어를 따릅니다.
1줄: 지금까지의 진행 상황 (어디까지 왔는지)
2줄: 바이어나 고객사의 반응, 주의할 점
3줄: 새 담당자가 가장 먼저 할 일
각 줄은 "- "로 시작하고 40자 안팎으로 짧게 씁니다. 기록에 없는 사실은 지어내지 말고, 모르면 그 언어로 "기록 없음"이라고 씁니다. 3줄 외에는 아무것도 쓰지 않습니다.`;

// 화면 언어 (PRD-auth N4): 고른 언어로 요약을 받습니다. 목록에 없는 값은 한국어로.
const SUMMARY_LANG: Record<string, string> = {
  ko: "한국어", en: "English", zh: "简体中文", ja: "日本語", vi: "Tiếng Việt", id: "Bahasa Indonesia", th: "ภาษาไทย",
  es: "Español", pt: "Português (Brasil)", fr: "Français", de: "Deutsch", ru: "Русский", ar: "العربية",
};

// 요청한 사람의 로그인 토큰으로만 데이터베이스를 읽는 클라이언트를 만듭니다 (공개용 키 + 사용자 토큰)
async function clientFor(request: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const token = request.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (!url || !key || !token) return null;
  const client = createClient(url, key, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.getUser(token);
  return error || !data.user ? null : client;
}

export async function POST(request: Request) {
  const db = await clientFor(request);
  if (!db) return Response.json({ ok: false, reason: "not_signed_in" }, { status: 401 });

  let companyId: number;
  let language = SUMMARY_LANG.ko;
  try {
    const body = (await request.json()) as { companyId?: unknown; lang?: unknown };
    companyId = Number(body.companyId);
    if (typeof body.lang === "string" && body.lang in SUMMARY_LANG) language = SUMMARY_LANG[body.lang];
    if (!Number.isInteger(companyId) || companyId <= 0) throw new Error("bad id");
  } catch {
    return Response.json({ ok: false, reason: "bad_request" }, { status: 400 });
  }

  try {
    const [company, activities] = await Promise.all([fetchCompany(companyId, db), fetchActivities(companyId, db)]);
    if (!company) return Response.json({ ok: false, reason: "not_found" }, { status: 404 }); // 다른 팀 고객사도 여기로
    if (activities.length === 0) return Response.json({ ok: false, reason: "no_activities" });
    if (!process.env.ANTHROPIC_API_KEY) return Response.json({ ok: false, reason: "no_key" });

    const timeline = [...activities]
      .reverse() // 오래된 기록부터
      .slice(-20)
      .map((a) => `- ${a.createdAt.slice(0, 10)} [${a.stageAfter}] ${a.content}${a.nextAction ? ` (다음 할 일: ${a.nextAction})` : ""}`)
      .join("\n");
    const prompt = `고객사: ${company.name} (${company.product})
현재 단계: ${company.stage}
다음 할 일: ${company.nextAction || "없음"}${company.nextAction && company.nextActionDue ? ` (마감 ${company.nextActionDue})` : ""}
주의점: ${company.caution || "없음"}
바이어 연락 창구: ${company.buyerContact || "없음"} / 인증: ${company.certStatus || "없음"} / 선호 연락: ${company.contactPref || "없음"} / 바이어 언어: ${company.buyerLanguage || "없음"}

상담 기록 (오래된 순):
${timeline}

답의 언어: ${language}`;

    const client = new Anthropic({ timeout: 25_000, maxRetries: 1 });
    const response = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 1024,
      output_config: { effort: "low" }, // 짧은 요약이라 빠르게
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default", // 안전 분류기가 거절하면 서버가 다른 모델로 다시 시도
      system: SYSTEM,
      messages: [{ role: "user", content: prompt }],
    });

    if (response.stop_reason === "refusal") {
      return Response.json({ ok: false, reason: "refusal" });
    }
    const text = response.content
      .map((b) => (b.type === "text" ? b.text : ""))
      .join("")
      .trim();
    const lines = text
      .split("\n")
      .map((l) => l.replace(/^[-•\d.\s]+/, "").trim())
      .filter(Boolean)
      .slice(0, 3);
    if (lines.length === 0) return Response.json({ ok: false, reason: "empty" });

    return Response.json({ ok: true, lines });
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) {
      console.error("AI 요약: API 키가 올바르지 않습니다");
    } else if (error instanceof Anthropic.RateLimitError) {
      console.error("AI 요약: 요청 한도 초과");
    } else if (error instanceof Anthropic.APIError) {
      console.error(`AI 요약: API 오류 ${error.status}`, error.message);
    } else {
      console.error("AI 요약 실패", error);
    }
    return Response.json({ ok: false, reason: "error" });
  }
}
