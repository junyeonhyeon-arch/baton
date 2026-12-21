import { Suspense } from "react";
import CompanyDetail from "./CompanyDetail";

// 화면 ③ 고객사 상세
export default function CompanyDetailPage() {
  return (
    <Suspense fallback={<p className="text-center text-slate-400">불러오는 중…</p>}>
      <CompanyDetail />
    </Suspense>
  );
}
