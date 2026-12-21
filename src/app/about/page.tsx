import Link from "next/link";

// 화면 ⑤ 소개 (문제와 근거) — 발표 첫 30초에 사용
const FACTS = [
  {
    big: "22.8%",
    label: "해외지사화사업 현지채용 전담직원 연평균 퇴사율 (2022~2025)",
    src: "데일리안, 2026 (국회 제출자료 인용)",
    href: "https://www.dailian.co.kr/news/view/1696406",
  },
  {
    big: "8.8곳",
    label: "전담직원 1명이 맡는 평균 고객사 수 (2025년, 412명이 3,631개사)",
    src: "데일리안, 2026",
    href: "https://www.dailian.co.kr/news/view/1696406",
  },
  {
    big: "70.3%",
    label: "바이어·거래선 발굴을 가장 큰 애로로 꼽은 수출기업 비율",
    src: "헤럴드경제, 2026 (무역협회 1,090개사 설문)",
    href: "https://biz.heraldcorp.com/article/10879858",
  },
];

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <p className="text-center text-xl font-bold leading-relaxed text-navy-900 sm:text-2xl">
        어제 담당자가 퇴사했습니다.
        <br />
        오늘 고객사에서 전화가 옵니다.
      </p>

      <ul className="mt-8 grid gap-3 sm:grid-cols-3">
        {FACTS.map((f) => (
          <li key={f.big} className="rounded-xl border border-navy-100 bg-white p-4">
            <div className="text-3xl font-bold text-navy-700">{f.big}</div>
            <p className="mt-1 text-sm text-slate-700">{f.label}</p>
            <a href={f.href} target="_blank" rel="noreferrer" className="mt-2 block text-xs text-slate-400 underline">
              {f.src}
            </a>
          </li>
        ))}
      </ul>

      <section className="mt-8 rounded-xl bg-navy-900 p-5 text-white">
        <h2 className="font-semibold">바통은 이렇게 풉니다</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-navy-100">
          <li>고객사마다 상담·바이어 기록을 한 카드에 쌓습니다.</li>
          <li>평소 남긴 기록이 그대로 인수인계 요약이 됩니다.</li>
          <li>관리자는 버튼 하나로 담당자를 바꾸고, 업무량을 한눈에 봅니다.</li>
        </ol>
      </section>

      <div className="mt-8 text-center">
        <Link href="/" className="inline-block rounded-xl bg-navy-700 px-6 py-3 font-semibold text-white hover:bg-navy-900">
          시연 시작하기
        </Link>
      </div>

      <p className="mt-10 text-center">
        <button disabled className="text-xs text-slate-300">
          시연 데이터 초기화 (4단계에서 연결)
        </button>
      </p>
    </div>
  );
}
