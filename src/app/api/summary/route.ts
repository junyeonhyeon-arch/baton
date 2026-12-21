import Anthropic from "@anthropic-ai/sdk";
import { fetchActivities, fetchCompany } from "@/lib/data";

// N1 AI 3줄 요약 (서버에서만 실행)
// - API 키는 서버 환경변수 ANTHROPIC_API_KEY에만 둡니다. 브라우저로는 절대 보내지 않습니다.
// - 키가 없거나 호출이 실패하면 { ok: false }를 돌려주고, 화면이 규칙 기반 요약(최근 기록 3개)을 대신 보여 줍니다.
// - 브라우저가 보낸 글이 아니라 고객사 번호만 받아서, 기록은 서버가 데이터베이스에서 직접 읽습니다.

const SYSTEM = `당신은 해외 지사화 사업의 고객사 인수인계를 돕는 도우미입니다.
고객사 정보와 상담 기록을 읽고, 새 담당자가 30초 안에 상황을 파악하도록 한국어로 정확히 3줄을 씁니다.
1줄: 지금까지의 진행 상황 (어디까지 왔는지)
2줄: 바이어나 고객사의 반응, 주의할 점
3줄: 새 담당자가 가장 먼저 할 일
각 줄은 "- "로 시작하고 40자 안팎으로 짧게 씁니다. 기록에 없는 사실은 지어내지 말고, 모르면 "기록 없음"이라고 씁니다. 3줄 외에는 아무것도 쓰지 않습니다.`;

export async function POST(request: Request) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json({ ok: false, reason: "no_key" });
  }

  let companyId: number;
  try {
    const body = (await request.json()) as { companyId?: unknown };
    companyId = Number(body.companyId);
    if (!Number.isInteger(companyId) || companyId <= 0) throw new Error("bad id");
  } catch {
    return Response.json({ ok: false, reason: "bad_request" }, { status: 400 });
  }

  try {
    const [company, activities] = await Promise.all([fetchCompany(companyId), fetchActivities(companyId)]);
    if (!company) return Response.json({ ok: false, reason: "not_found" }, { status: 404 });
    if (activities.length === 0) return Response.json({ ok: false, reason: "no_activities" });

    const timeline = [...activities]
      .reverse() // 오래된 기록부터
      .slice(-20)
      .map((a) => `- ${a.createdAt.slice(0, 10)} [${a.stageAfter}] ${a.content}${a.nextAction ? ` (다음 할 일: ${a.nextAction})` : ""}`)
      .join("\n");
    const prompt = `고객사: ${company.name} (${company.product})
현재 단계: ${company.stage}
다음 할 일: ${company.nextAction || "없음"}
주의점: ${company.caution || "없음"}

상담 기록 (오래된 순):
${timeline}`;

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
