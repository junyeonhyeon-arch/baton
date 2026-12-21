// 시연용 가짜 데이터 (PRD 8장). 모든 인물·회사는 가상입니다.
// Supabase 환경변수가 없을 때 '오프라인 모드'로 화면을 띄우는 데 씁니다 (PRD 11장).
import type { Activity, Company, Staff } from "./types";

export const STAFF: Staff[] = [
  { id: 1, name: "박서진", role: "staff", status: "leaving" },
  { id: 2, name: "응우옌 티 하", role: "staff", status: "active" },
  { id: 3, name: "리 민 쩌우", role: "staff", status: "active" },
  { id: 4, name: "다나 림", role: "staff", status: "active" },
  { id: 5, name: "강도윤", role: "manager", status: "active" },
];

const base = { previousOwnerId: null, isNewHandover: false, handoverDaysLeft: null };

export const COMPANIES: Company[] = [
  { ...base, id: 1, name: "ㄱ코스메틱", product: "기초화장품", ownerId: 1, stage: "샘플", nextAction: "바이어 피드백 요청", caution: "가격 재협상 언급", daysAgo: 18 },
  { ...base, id: 2, name: "ㄴ푸드", product: "김스낵", ownerId: 1, stage: "상담", nextAction: "현지 유통사 2곳 소개", caution: "유통기한 표기 확인 필요", daysAgo: 16 },
  { ...base, id: 3, name: "ㄷ테크", product: "산업용 센서", ownerId: 1, stage: "견적", nextAction: "단가표 수정본 전달", caution: "수량 할인 요청 있음", daysAgo: 10 },
  { ...base, id: 4, name: "ㄹ메디칼", product: "체온계", ownerId: 1, stage: "상담", nextAction: "인증 서류 목록 안내", caution: "현지 인증 기간 김", daysAgo: 9 },
  { ...base, id: 5, name: "ㅁ리빙", product: "주방용품", ownerId: 1, stage: "계약", nextAction: "선적 일정 확인", caution: "첫 선적 소량", daysAgo: 3 },
  { ...base, id: 6, name: "ㅂ패션", product: "기능성 의류", ownerId: 2, stage: "샘플", nextAction: "사이즈 샘플 재발송", caution: "사이즈 표기 차이", daysAgo: 12 },
  { ...base, id: 7, name: "ㅅ에너지", product: "태양광 부품", ownerId: 2, stage: "견적", nextAction: "바이어 회신 대기", caution: "결제 조건 협의 중", daysAgo: 2 },
  { ...base, id: 8, name: "ㅇ바이오", product: "건강기능식품", ownerId: 3, stage: "상담", nextAction: "현지 등록 요건 조사", caution: "성분 규제 확인", daysAgo: 20 },
  { ...base, id: 9, name: "ㅈ모빌리티", product: "전동킥보드 부품", ownerId: 3, stage: "샘플", nextAction: "품질 테스트 결과 공유", caution: "납기 민감", daysAgo: 5 },
  { ...base, id: 10, name: "ㅊ스틸", product: "볼트·너트", ownerId: 4, stage: "견적", nextAction: "수량별 가격 제시", caution: "경쟁사 견적 있음", daysAgo: 8 },
  { ...base, id: 11, name: "ㅋ키즈", product: "유아용품", ownerId: 4, stage: "상담", nextAction: "전시회 부스 초청", caution: "안전 인증 문의", daysAgo: 1 },
  { ...base, id: 12, name: "ㅌ뷰티툴", product: "미용기기", ownerId: 4, stage: "샘플", nextAction: "바이어 재연락", caution: "담당 바이어 휴가 중", daysAgo: 15 },
];

const daysAgoIso = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString();

export const ACTIVITIES: Activity[] = [
  { id: 1, companyId: 1, authorId: 1, content: "첫 상담. 동남아 드럭스토어 진출 희망", stageAfter: "상담", nextAction: "바이어 후보 3곳 찾기", createdAt: daysAgoIso(40) },
  { id: 2, companyId: 1, authorId: 1, content: "가상 바이어 A사와 화상 미팅, 샘플 요청 받음", stageAfter: "상담", nextAction: "샘플 3종 발송", createdAt: daysAgoIso(25) },
  { id: 3, companyId: 1, authorId: 1, content: "샘플 3종 발송 완료. 바이어가 가격 재협상 가능성 언급", stageAfter: "샘플", nextAction: "바이어 피드백 요청", createdAt: daysAgoIso(18) },
];
