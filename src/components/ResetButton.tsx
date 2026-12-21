"use client";

import { useState } from "react";
import { resetDemo } from "@/lib/data";
import { isOffline } from "@/lib/supabase";

// 시연 데이터 초기화 (PRD F6). 소개 화면 하단의 작은 링크로만 들어갑니다.
export default function ResetButton() {
  const [state, setState] = useState<"idle" | "working" | "done" | "error">("idle");

  async function run() {
    if (!window.confirm("모든 기록과 담당자 변경을 처음 샘플 상태로 되돌릴까요?")) return;
    setState("working");
    try {
      await resetDemo();
      setState("done");
    } catch (e) {
      console.error(e);
      setState("error");
    }
  }

  if (isOffline) return <span className="text-xs text-slate-300">오프라인 모드 (초기화 불필요)</span>;

  return (
    <span className="text-xs">
      <button onClick={run} disabled={state === "working"} className="text-slate-400 underline-offset-2 hover:underline">
        {state === "working" ? "초기화 중…" : "시연 데이터 초기화"}
      </button>
      {state === "done" && <span className="ml-2 text-emerald-600">처음 상태로 되돌렸어요</span>}
      {state === "error" && <span className="ml-2 text-rose-600">초기화하지 못했어요. 잠시 후 다시 시도해 주세요.</span>}
    </span>
  );
}
