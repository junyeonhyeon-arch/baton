import { createClient } from "@supabase/supabase-js";

// 공개용 키(publishable/anon)만 씁니다. 값은 .env.local 과 Vercel 환경변수에서 읽습니다.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// 가입판: 로그인 상태를 브라우저에 저장해 새로고침해도 유지합니다.
// 환경변수가 없으면 오프라인 모드(샘플 데이터 읽기 전용)로 동작합니다.
export const isOffline = !url || !key;

export const supabase = url && key ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } }) : null;
