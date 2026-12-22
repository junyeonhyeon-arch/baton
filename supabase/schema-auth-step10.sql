-- 바통 가입판 10단계 (PRD-auth N8): 바이어 시간대. Supabase 'baton-auth'에만 적용.
-- N9 실적 집계는 기존 표(activities·handovers·companies)를 읽기만 하므로 DB 변경이 없습니다.

alter table public.companies
  add column buyer_timezone text not null default '' check (length(buyer_timezone) <= 64);

-- 핵심 정보 고치기에 시간대를 추가. p_buyer_timezone이 null이면 시간대는 그대로 둡니다
-- (예전 화면이 5개 값만 보내도 동작하도록). 시간대 이름은 데이터베이스가 아는 것만 받습니다.
drop function public.update_company_info(bigint, text, text, text, text);
create function public.update_company_info(
  p_company_id bigint, p_buyer_contact text, p_cert_status text, p_contact_pref text, p_buyer_language text,
  p_buyer_timezone text default null
) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_team bigint := private.my_team_id();
  v_company public.companies;
begin
  if v_team is null then raise exception 'not_in_team'; end if;
  select * into v_company from public.companies where id = p_company_id and team_id = v_team;
  if not found then raise exception 'not_found'; end if;
  if v_company.owner_id <> auth.uid() and not private.is_manager() then raise exception 'owner_only'; end if;
  if greatest(length(coalesce(p_buyer_contact, '')), length(coalesce(p_cert_status, '')),
              length(coalesce(p_contact_pref, '')), length(coalesce(p_buyer_language, ''))) > 100 then
    raise exception 'too_long';
  end if;
  if coalesce(p_buyer_timezone, '') <> ''
     and not exists (select 1 from pg_catalog.pg_timezone_names where name = p_buyer_timezone) then
    raise exception 'bad_timezone';
  end if;
  update public.companies
     set buyer_contact = trim(coalesce(p_buyer_contact, '')),
         cert_status = trim(coalesce(p_cert_status, '')),
         contact_pref = trim(coalesce(p_contact_pref, '')),
         buyer_language = trim(coalesce(p_buyer_language, '')),
         buyer_timezone = coalesce(p_buyer_timezone, buyer_timezone)
   where id = p_company_id;
end;
$$;

-- 샘플에 바이어 시간대(바이어 언어에 맞춘 가상의 동남아 도시)를 넣습니다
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
      (1, 'ㄱ코스메틱', '기초화장품', '샘플', '바이어 피드백 요청', '가격 재협상 언급', 18, '가상 A사 구매팀', '현지 화장품 등록 서류 준비 중', '메일(오전)', '영어', 2, 'Asia/Singapore'),
      (2, 'ㄴ푸드', '김스낵', '상담', '현지 유통사 2곳 소개', '유통기한 표기 확인 필요', 16, '가상 유통사 B·C 2곳', '해당 없음', '메신저', '베트남어', -2, 'Asia/Ho_Chi_Minh'),
      (3, 'ㄷ테크', '산업용 센서', '견적', '단가표 수정본 전달', '수량 할인 요청 있음', 10, '가상 D사 기술구매 담당', 'CE 인증 보유', '메일', '영어', 1, 'Asia/Singapore'),
      (4, 'ㄹ메디칼', '체온계', '상담', '인증 서류 목록 안내', '현지 인증 기간 김', 9, '', '현지 의료기기 인증 신청 전', '전화', '', 5, ''),
      (5, 'ㅁ리빙', '주방용품', '계약', '선적 일정 확인', '첫 선적 소량', 3, '가상 E사 수입팀', '해당 없음', '메일', '태국어', 10, 'Asia/Bangkok'),
      (6, 'ㅂ패션', '기능성 의류', '샘플', '사이즈 샘플 재발송', '사이즈 표기 차이', 12, '가상 F사 MD', '해당 없음', '메신저', '영어', 0, 'Asia/Singapore'),
      (7, 'ㅅ에너지', '태양광 부품', '견적', '바이어 회신 대기', '결제 조건 협의 중', 2, '가상 G사 조달팀', '현지 인증 완료', '메일', '영어', null::int, 'Asia/Singapore'),
      (8, 'ㅇ바이오', '건강기능식품', '상담', '현지 등록 요건 조사', '성분 규제 확인', 20, '', '성분 규제 확인 중', '전화', '인도네시아어', -1, 'Asia/Jakarta'),
      (9, 'ㅈ모빌리티', '전동킥보드 부품', '샘플', '품질 테스트 결과 공유', '납기 민감', 5, '가상 H사 품질팀', '시험성적서 준비 중', '메일', '영어', 3, 'Asia/Singapore'),
      (10, 'ㅊ스틸', '볼트·너트', '견적', '수량별 가격 제시', '경쟁사 견적 있음', 8, '가상 I사 구매팀', '해당 없음', '메일', '영어', 4, 'Asia/Singapore'),
      (11, 'ㅋ키즈', '유아용품', '상담', '전시회 부스 초청', '안전 인증 문의', 1, '', '안전 인증 문의 단계', '메신저', '', 14, ''),
      (12, 'ㅌ뷰티툴', '미용기기', '샘플', '바이어 재연락', '담당 바이어 휴가 중', 15, '가상 J사 (담당 바이어 휴가 중)', '해당 없음', '메일', '말레이어', 6, 'Asia/Kuala_Lumpur')
    ) as t(idx, name, product, stage, next_action, caution, days, buyer_contact, cert_status, contact_pref, buyer_language, due, buyer_timezone)
    order by idx
  loop
    v_owner := v_staff[1 + ((r.idx - 1) % v_n)];
    insert into public.companies (team_id, name, product, owner_id, stage, next_action, caution, last_activity_at,
                                  next_action_due, buyer_contact, cert_status, contact_pref, buyer_language, buyer_timezone)
    values (v_team, r.name, r.product, v_owner, r.stage, r.next_action, r.caution, now() - make_interval(days => r.days),
            current_date + r.due, r.buyer_contact, r.cert_status, r.contact_pref, r.buyer_language, r.buyer_timezone)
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

revoke all on function public.update_company_info(bigint, text, text, text, text, text) from public, anon;
grant execute on function public.update_company_info(bigint, text, text, text, text, text) to authenticated;

-- 이미 들어 있는 샘플 고객사에도 같은 시간대를 채웁니다
update public.companies c set buyer_timezone = v.tz
from (values ('영어', 'Asia/Singapore'), ('베트남어', 'Asia/Ho_Chi_Minh'), ('태국어', 'Asia/Bangkok'),
             ('인도네시아어', 'Asia/Jakarta'), ('말레이어', 'Asia/Kuala_Lumpur')) as v(lang, tz)
where c.buyer_language = v.lang and c.buyer_timezone = '';
