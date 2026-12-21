import { Suspense } from "react";
import CompanyDetail from "./CompanyDetail";
import { Loading } from "@/components/ui";

// 화면 ③ 고객사 상세
export default function CompanyDetailPage() {
  return (
    <Suspense fallback={<Loading />}>
      <CompanyDetail />
    </Suspense>
  );
}
