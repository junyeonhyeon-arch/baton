-- 바통 가입판 4단계: 쓰기 함수 (PRD-auth 7-3). Supabase 프로젝트 'baton-auth'에 마이그레이션으로 적용.
-- 모든 함수는 security definer이지만, 안에서 "로그인한 사람의 팀과 역할"을 직접 확인합니다.
-- 팀이 다른 고객사·사람을 가리키면 '없는 것'처럼 거절합니다.

-- 기록 남기기: 담당 직원 또는 팀 관리자만. 작성자는 로그인한 사람으로 자동.
create or replace function public.add_activity(
  p_company_id bigint, p_content text, p_stage text, p_next_action text
) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_team bigint := private.my_team_id();
  v_company public.companies;
  v_id bigint;
  v_at timestamptz;
begin
  if v_team is null then raise exception 'not_in_team'; end if;
  select * into v_company from public.companies where id = p_company_id and team_id = v_team;
  if not found then raise exception 'not_found'; end if;
  if v_company.owner_id <> v_uid and not private.is_manager() then raise exception 'owner_only'; end if;
  if length(trim(coalesce(p_content, ''))) = 0 then raise exception 'empty_content'; end if;

  insert into public.activities (team_id, company_id, author_id, content, stage_after, next_action)
  values (v_team, p_company_id, v_uid, trim(p_content), p_stage, trim(coalesce(p_next_action, '')))
  returning id, created_at into v_id, v_at;

  update public.companies
     set stage = p_stage,
         next_action = case when trim(coalesce(p_next_action, '')) = '' then next_action else trim(p_next_action) end,
         last_activity_at = v_at,
         is_new_handover = false
   where id = p_company_id;
  return v_id;
end;
$$;

-- 담당자 변경·재배정: 관리자만, 같은 팀 사람끼리만. 실패하면 아무것도 바뀌지 않음.
create or replace function public.transfer_companies(
  p_company_ids bigint[], p_from_staff_id uuid, p_to_staff_id uuid
) returns int
language plpgsql security definer set search_path = ''
as $$
declare
  v_team bigint := private.my_team_id();
  v_count int;
begin
  if not private.is_manager() then raise exception 'manager_only'; end if;
  if p_from_staff_id = p_to_staff_id then raise exception 'same_staff'; end if;
  if not exists (select 1 from public.profiles where id = p_from_staff_id and team_id = v_team)
     or not exists (select 1 from public.profiles where id = p_to_staff_id and team_id = v_team) then
    raise exception 'not_found';
  end if;

  update public.companies
     set previous_owner_id = owner_id, owner_id = p_to_staff_id, is_new_handover = true, handed_over_at = now()
   where id = any (p_company_ids) and owner_id = p_from_staff_id and team_id = v_team;
  get diagnostics v_count = row_count;
  if v_count = 0 then raise exception 'no_companies'; end if;

  insert into public.handovers (team_id, from_staff_id, to_staff_id, company_count)
  values (v_team, p_from_staff_id, p_to_staff_id, v_count);
  return v_count;
end;
$$;

-- 고객사 추가: 관리자만, 담당자는 같은 팀 사람
create or replace function public.add_company(
  p_name text, p_product text, p_stage text, p_owner_id uuid, p_next_action text, p_caution text
) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare
  v_team bigint := private.my_team_id();
  v_id bigint;
begin
  if not private.is_manager() then raise exception 'manager_only'; end if;
  if length(trim(coalesce(p_name, ''))) = 0 then raise exception 'empty_name'; end if;
  if not exists (select 1 from public.profiles where id = p_owner_id and team_id = v_team) then raise exception 'not_found'; end if;

  insert into public.companies (team_id, name, product, stage, owner_id, next_action, caution)
  values (v_team, trim(p_name), trim(coalesce(p_product, '')), p_stage, p_owner_id,
          trim(coalesce(p_next_action, '')), trim(coalesce(p_caution, '')))
  returning id into v_id;
  return v_id;
end;
$$;

-- 직원 '퇴사 예정' 표시 켜고 끄기: 관리자만, 같은 팀 직원만
create or replace function public.set_staff_status(p_staff_id uuid, p_status text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.is_manager() then raise exception 'manager_only'; end if;
  update public.profiles set status = p_status
   where id = p_staff_id and team_id = private.my_team_id() and role = 'staff';
  if not found then raise exception 'not_found'; end if;
end;
$$;

-- 초대 코드 새로 만들기: 관리자만. 예전 코드는 바로 못 쓰게 됨
create or replace function public.regenerate_invite_code()
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_code text;
begin
  if not private.is_manager() then raise exception 'manager_only'; end if;
  v_code := private.new_invite_code();
  update public.teams set invite_code = v_code where id = private.my_team_id();
  return v_code;
end;
$$;

-- 샘플 고객사 넣기 (PRD-auth 8장): 관리자만, 우리 팀 데이터만.
-- p_replace = false: 고객사가 하나도 없을 때만 넣음
-- p_replace = true : 우리 팀 고객사·기록·인수인계 기록을 지우고 다시 넣음 (삭제의 유일한 예외)
-- 모든 회사·기록은 가상입니다. 직원들에게 돌아가며 배정하고, 직원이 없으면 관리자에게 배정합니다.
create or replace function public.seed_team_sample(p_replace boolean default false)
returns int
language plpgsql security definer set search_path = ''
as $$
declare
  v_team bigint := private.my_team_id();
  v_staff uuid[];
  v_n int;
  v_ids bigint[] := '{}';
  v_owners uuid[] := '{}';
  r record;
  v_id bigint;
  v_owner uuid;
begin
  if not private.is_manager() then raise exception 'manager_only'; end if;

  if p_replace then
    delete from public.activities where team_id = v_team;
    delete from public.handovers where team_id = v_team;
    delete from public.companies where team_id = v_team;
  elsif exists (select 1 from public.companies where team_id = v_team) then
    raise exception 'team_not_empty';
  end if;

  select array_agg(id order by created_at) into v_staff
    from public.profiles where team_id = v_team and role = 'staff' and status = 'active';
  if v_staff is null then
    select array_agg(id) into v_staff from public.profiles where id = auth.uid();
  end if;
  v_n := array_length(v_staff, 1);

  for r in
    select * from (values
      (1, 'ㄱ코스메틱', '기초화장품', '샘플', '바이어 피드백 요청', '가격 재협상 언급', 18),
      (2, 'ㄴ푸드', '김스낵', '상담', '현지 유통사 2곳 소개', '유통기한 표기 확인 필요', 16),
      (3, 'ㄷ테크', '산업용 센서', '견적', '단가표 수정본 전달', '수량 할인 요청 있음', 10),
      (4, 'ㄹ메디칼', '체온계', '상담', '인증 서류 목록 안내', '현지 인증 기간 김', 9),
      (5, 'ㅁ리빙', '주방용품', '계약', '선적 일정 확인', '첫 선적 소량', 3),
      (6, 'ㅂ패션', '기능성 의류', '샘플', '사이즈 샘플 재발송', '사이즈 표기 차이', 12),
      (7, 'ㅅ에너지', '태양광 부품', '견적', '바이어 회신 대기', '결제 조건 협의 중', 2),
      (8, 'ㅇ바이오', '건강기능식품', '상담', '현지 등록 요건 조사', '성분 규제 확인', 20),
      (9, 'ㅈ모빌리티', '전동킥보드 부품', '샘플', '품질 테스트 결과 공유', '납기 민감', 5),
      (10, 'ㅊ스틸', '볼트·너트', '견적', '수량별 가격 제시', '경쟁사 견적 있음', 8),
      (11, 'ㅋ키즈', '유아용품', '상담', '전시회 부스 초청', '안전 인증 문의', 1),
      (12, 'ㅌ뷰티툴', '미용기기', '샘플', '바이어 재연락', '담당 바이어 휴가 중', 15)
    ) as t(idx, name, product, stage, next_action, caution, days)
    order by idx
  loop
    v_owner := v_staff[1 + ((r.idx - 1) % v_n)];
    insert into public.companies (team_id, name, product, owner_id, stage, next_action, caution, last_activity_at)
    values (v_team, r.name, r.product, v_owner, r.stage, r.next_action, r.caution, now() - make_interval(days => r.days))
    returning id into v_id;
    v_ids := v_ids || v_id;
    v_owners := v_owners || v_owner;
  end loop;

  insert into public.activities (team_id, company_id, author_id, content, stage_after, next_action, created_at)
  select v_team, v_ids[a.idx], v_owners[a.idx], a.content, a.stage, a.next_action, now() - make_interval(days => a.days)
    from (values
      (1, '첫 상담. 동남아 드럭스토어 진출 희망', '상담', '바이어 후보 3곳 찾기', 40),
      (1, '가상 바이어 A사와 화상 미팅, 샘플 요청 받음', '상담', '샘플 3종 발송', 25),
      (1, '샘플 3종 발송 완료. 바이어가 가격 재협상 가능성 언급', '샘플', '바이어 피드백 요청', 18),
      (2, '김스낵 현지 시장 반응 문의 상담', '상담', '현지 유통사 2곳 소개', 16),
      (3, '단가표 전달, 수량 할인 요청 받음', '견적', '단가표 수정본 전달', 10),
      (4, '체온계 현지 인증 절차 문의', '상담', '인증 서류 목록 안내', 9),
      (5, '첫 계약 체결, 소량 선적 예정', '계약', '선적 일정 확인', 3),
      (6, '사이즈 샘플 도착, 표기 차이 지적', '샘플', '사이즈 샘플 재발송', 12),
      (7, '견적서 발송, 결제 조건 협의 시작', '견적', '바이어 회신 대기', 2),
      (8, '건강기능식품 등록 가능 여부 상담', '상담', '현지 등록 요건 조사', 20),
      (9, '부품 샘플 품질 테스트 진행 중', '샘플', '품질 테스트 결과 공유', 5),
      (10, '견적 요청 접수, 경쟁사 견적 존재 확인', '견적', '수량별 가격 제시', 8),
      (11, '유아용품 첫 상담, 안전 인증 문의', '상담', '전시회 부스 초청', 1),
      (12, '미용기기 샘플 발송', '샘플', '바이어 회신 대기', 16),
      (12, '바이어 휴가로 회신 지연, 복귀일 확인 요청', '샘플', '바이어 재연락', 15)
    ) as a(idx, content, stage, next_action, days);

  return array_length(v_ids, 1);
end;
$$;

revoke all on function
  public.add_activity(bigint, text, text, text),
  public.transfer_companies(bigint[], uuid, uuid),
  public.add_company(text, text, text, uuid, text, text),
  public.set_staff_status(uuid, text),
  public.regenerate_invite_code(),
  public.seed_team_sample(boolean)
from public, anon;
grant execute on function
  public.add_activity(bigint, text, text, text),
  public.transfer_companies(bigint[], uuid, uuid),
  public.add_company(text, text, text, uuid, text, text),
  public.set_staff_status(uuid, text),
  public.regenerate_invite_code(),
  public.seed_team_sample(boolean)
to authenticated;
