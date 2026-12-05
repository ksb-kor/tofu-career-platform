
-- 두부쌤 진로탐색 플랫폼 v2 보안·운영 스키마
-- 실행 전 Supabase Dashboard > Database > Backups에서 백업을 권장합니다.
-- 절대 service_role 키를 브라우저 config.js에 넣지 마세요.

create extension if not exists pgcrypto;

-- 1) 교사 허용 목록
create table if not exists public.dubu_teacher_allowlist(
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.dubu_teacher_allowlist enable row level security;
revoke all on public.dubu_teacher_allowlist from anon, authenticated;
grant select on public.dubu_teacher_allowlist to authenticated;
drop policy if exists "teacher can read own allowlist" on public.dubu_teacher_allowlist;
drop policy if exists "teacher can read own allowlist" on public.dubu_teacher_allowlist;
create policy "teacher can read own allowlist" on public.dubu_teacher_allowlist
for select to authenticated using (user_id = auth.uid());

create or replace function public.is_dubu_teacher()
returns boolean language sql stable security definer
set search_path=public
as $$ select exists(select 1 from public.dubu_teacher_allowlist a where a.user_id=auth.uid()); $$;
revoke all on function public.is_dubu_teacher() from public;
grant execute on function public.is_dubu_teacher() to authenticated;

-- 2) 학급 / 참여자 멤버십. 학생은 Edge Function을 통해서만 학급에 가입합니다.
create table if not exists public.dubu_classes(
  id uuid primary key default gen_random_uuid(),
  class_name text not null unique check (class_name in ('1반','2반','3반','4반','5반','6반')),
  join_code_hash text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.dubu_class_memberships(
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.dubu_classes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  student_alias text,
  created_at timestamptz not null default now(),
  unique(class_id,user_id)
);
alter table public.dubu_classes enable row level security;
alter table public.dubu_class_memberships enable row level security;
revoke all on public.dubu_classes, public.dubu_class_memberships from anon, authenticated;
grant select,insert,update,delete on public.dubu_classes to authenticated;
grant select on public.dubu_class_memberships to authenticated;
drop policy if exists "teacher manages classes" on public.dubu_classes;
create policy "teacher manages classes" on public.dubu_classes for all to authenticated
using (public.is_dubu_teacher()) with check (public.is_dubu_teacher());
drop policy if exists "member or teacher reads membership" on public.dubu_class_memberships;
create policy "member or teacher reads membership" on public.dubu_class_memberships for select to authenticated
using (user_id=auth.uid() or public.is_dubu_teacher());

-- 3) 학급별 분리 저장 데이터. JSON 전체 단일 행을 학생에게 공개하지 않습니다.
create table if not exists public.dubu_class_progress(
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.dubu_classes(id) on delete cascade,
  activity_key text not null,
  student_id uuid not null references auth.users(id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  progress_percent integer not null default 0 check(progress_percent between 0 and 100),
  completed boolean not null default false,
  updated_at timestamptz not null default now(),
  unique(class_id,activity_key,student_id)
);
alter table public.dubu_class_progress enable row level security;
revoke all on public.dubu_class_progress from anon;
grant select,insert,update on public.dubu_class_progress to authenticated;
drop policy if exists "students access own class progress" on public.dubu_class_progress;
create policy "students access own class progress" on public.dubu_class_progress
for select to authenticated using (
  student_id=auth.uid() and exists(select 1 from public.dubu_class_memberships m where m.class_id=dubu_class_progress.class_id and m.user_id=auth.uid())
  or public.is_dubu_teacher()
);
drop policy if exists "students write own progress" on public.dubu_class_progress;
create policy "students write own progress" on public.dubu_class_progress
for insert to authenticated with check (
  student_id=auth.uid() and exists(select 1 from public.dubu_class_memberships m where m.class_id=dubu_class_progress.class_id and m.user_id=auth.uid())
);
drop policy if exists "students update own progress" on public.dubu_class_progress;
create policy "students update own progress" on public.dubu_class_progress
for update to authenticated using(student_id=auth.uid() and exists(select 1 from public.dubu_class_memberships m where m.class_id=dubu_class_progress.class_id and m.user_id=auth.uid())) with check(student_id=auth.uid() and exists(select 1 from public.dubu_class_memberships m where m.class_id=dubu_class_progress.class_id and m.user_id=auth.uid()));

-- 4) 학급별 현황 집계용 view: 교사에게만 노출
create or replace view public.dubu_class_dashboard
with (security_invoker=true) as
select c.id as class_id,c.class_name,
 count(distinct p.student_id)::int as participant_count,
 count(distinct p.activity_key)::int as group_count,
 count(*) filter(where p.completed)::int as completed_count,
 coalesce(round(avg(p.progress_percent))::int,0) as progress_percent,
 max(p.updated_at) as updated_at
from public.dubu_classes c
left join public.dubu_class_progress p on p.class_id=c.id
group by c.id,c.class_name;
revoke all on public.dubu_class_dashboard from public;
grant select on public.dubu_class_dashboard to authenticated;
-- 뷰에 대한 교사 접근은 underlying table RLS와 membership policies를 따릅니다.

-- 5) 교사 백업
create table if not exists public.dubu_platform_backups(
 id uuid primary key default gen_random_uuid(),
 created_by uuid not null references auth.users(id),
 backup_json jsonb not null,
 created_at timestamptz not null default now()
);
alter table public.dubu_platform_backups enable row level security;
revoke all on public.dubu_platform_backups from anon;
grant select,insert on public.dubu_platform_backups to authenticated;
drop policy if exists "teacher backup access" on public.dubu_platform_backups;
create policy "teacher backup access" on public.dubu_platform_backups for all to authenticated
using(public.is_dubu_teacher()) with check(public.is_dubu_teacher());



-- 6) 교사 평가 및 수업 보고서 원자료
create table if not exists public.dubu_class_evaluations(
 id uuid primary key default gen_random_uuid(),
 class_id uuid not null references public.dubu_classes(id) on delete cascade,
 evaluator_id uuid not null references auth.users(id),
 score integer not null check(score between 1 and 5),
 summary text not null default '',
 strengths text not null default '',
 next_steps text not null default '',
 created_at timestamptz not null default now()
);
alter table public.dubu_class_evaluations enable row level security;
revoke all on public.dubu_class_evaluations from anon;
grant select,insert on public.dubu_class_evaluations to authenticated;
drop policy if exists "teacher manages class evaluations" on public.dubu_class_evaluations;
create policy "teacher manages class evaluations" on public.dubu_class_evaluations
for all to authenticated using(public.is_dubu_teacher()) with check(public.is_dubu_teacher());

-- 7) 기존 위험한 단일 JSON 공개 정책 즉시 폐쇄.
-- 테이블이 존재하는 구형 설치에만 적용합니다. 새 프로젝트에서는 이 블록을 건너뜁니다.
-- 학생에게 단일 JSON 전체 읽기/쓰기 권한을 주지 않습니다.
do $legacy$
begin
  if to_regclass('public.hs_platform_kv') is not null then
    execute 'alter table public.hs_platform_kv enable row level security';
    execute 'drop policy if exists "Allow public read hs_platform_kv" on public.hs_platform_kv';
    execute 'drop policy if exists "Allow public upsert hs_platform_kv" on public.hs_platform_kv';
    execute 'drop policy if exists "Allow public update hs_platform_kv" on public.hs_platform_kv';
    execute 'drop policy if exists "public read" on public.hs_platform_kv';
    execute 'drop policy if exists "public insert" on public.hs_platform_kv';
    execute 'drop policy if exists "public update" on public.hs_platform_kv';
    execute 'drop policy if exists "Allow anon read" on public.hs_platform_kv';
    execute 'drop policy if exists "Allow anon write" on public.hs_platform_kv';
    execute 'drop policy if exists "teacher only legacy state" on public.hs_platform_kv';
    execute 'create policy "teacher only legacy state" on public.hs_platform_kv for all to authenticated using(public.is_dubu_teacher()) with check(public.is_dubu_teacher())';
    execute 'revoke all on public.hs_platform_kv from anon';
    execute 'grant select,insert,update,delete on public.hs_platform_kv to authenticated';
  end if;
end
$legacy$;

-- 8) Realtime publication 등록(이미 등록된 경우 무시)
do $$ begin
  alter publication supabase_realtime add table public.dubu_class_progress;
exception when duplicate_object then null; when undefined_object then null; end $$;


-- 9) 검증용 예시 모둠 데이터. 실제 학생 계정/개인정보를 만들지 않습니다.
create table if not exists public.dubu_demo_class_activity(
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.dubu_classes(id) on delete cascade,
  group_label text not null,
  sample_student_count integer not null default 3 check(sample_student_count between 1 and 10),
  progress_percent integer not null default 50 check(progress_percent between 0 and 100),
  completed boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.dubu_demo_class_activity enable row level security;
revoke all on public.dubu_demo_class_activity from anon, authenticated;
grant select on public.dubu_demo_class_activity to authenticated;
drop policy if exists "teacher reads demo activity" on public.dubu_demo_class_activity;
create policy "teacher reads demo activity" on public.dubu_demo_class_activity
for select to authenticated using(public.is_dubu_teacher());

-- 실제 데이터와 예시 데이터를 합산하는 교사용 현황판
create or replace view public.dubu_class_dashboard
with (security_invoker=true) as
with real_stats as (
 select c.id as class_id,
   count(distinct p.student_id)::int as real_students,
   count(distinct p.activity_key)::int as real_groups,
   count(*) filter(where p.completed)::int as real_completed,
   coalesce(round(avg(p.progress_percent))::int,0) as real_progress,
   max(p.updated_at) as real_updated
 from public.dubu_classes c
 left join public.dubu_class_progress p on p.class_id=c.id
 group by c.id
), demo_stats as (
 select class_id,coalesce(sum(sample_student_count),0)::int as demo_students,
   count(*)::int as demo_groups,count(*) filter(where completed)::int as demo_completed,
   coalesce(round(avg(progress_percent))::int,0) as demo_progress,max(updated_at) as demo_updated
 from public.dubu_demo_class_activity group by class_id
)
select c.id as class_id,c.class_name,
 coalesce(r.real_students,0)+coalesce(d.demo_students,0) as participant_count,
 coalesce(r.real_groups,0)+coalesce(d.demo_groups,0) as group_count,
 coalesce(r.real_completed,0)+coalesce(d.demo_completed,0) as completed_count,
 case when coalesce(r.real_groups,0)+coalesce(d.demo_groups,0)=0 then 0
 else round((coalesce(r.real_progress,0)*coalesce(r.real_groups,0)+coalesce(d.demo_progress,0)*coalesce(d.demo_groups,0))::numeric/nullif(coalesce(r.real_groups,0)+coalesce(d.demo_groups,0),0))::int end as progress_percent,
 greatest(r.real_updated,d.demo_updated) as updated_at,
 (coalesce(d.demo_groups,0)>0) as has_demo_data
from public.dubu_classes c left join real_stats r on r.class_id=c.id left join demo_stats d on d.class_id=c.id;
revoke all on public.dubu_class_dashboard from public,anon;
grant select on public.dubu_class_dashboard to authenticated;

-- 교사만 실행할 수 있는 원자적 초기화. p_class_name=NULL이면 6개 학급 전체.
-- legacy JSON은 공유 단일 행이므로 전체 초기화 때만 삭제합니다.
create or replace function public.dubu_teacher_reset_classroom(p_class_name text default null,p_seed_demo boolean default true)
returns jsonb language plpgsql security definer set search_path=public,auth
as $$
declare v_class_id uuid; v_deleted jsonb; v_table text;
begin
 if auth.uid() is null or not public.is_dubu_teacher() then
   raise exception 'teacher_only' using errcode='42501';
 end if;
 if p_class_name is not null and p_class_name not in ('1반','2반','3반','4반','5반','6반') then
   raise exception 'invalid_class_name';
 end if;
 if p_class_name is null then
   delete from public.dubu_class_progress;
   delete from public.dubu_class_memberships;
   delete from public.dubu_class_evaluations;
   delete from public.dubu_demo_class_activity;
   delete from public.dubu_platform_backups;
   if to_regclass('public.hs_platform_kv') is not null then
     execute 'delete from public.hs_platform_kv where key = $1' using 'main_state_v2';
   end if;
   -- 이전 버전에서 사용하던 부가 수업/투표/소셜 테이블이 존재하면 전체 초기화 시 함께 비웁니다.
   foreach v_table in array array['dubu_school_votes','dubu_exhibit_comments','dubu_exhibit_likes','dubu_lessons','dubu_class_groups','dubu_class_notices','dubu_class_records'] loop
     if to_regclass('public.' || v_table) is not null then
       execute format('delete from public.%I',v_table);
     end if;
   end loop;
 else
   select id into v_class_id from public.dubu_classes where class_name=p_class_name;
   if v_class_id is null then raise exception 'class_not_found'; end if;
   delete from public.dubu_class_progress where class_id=v_class_id;
   delete from public.dubu_class_memberships where class_id=v_class_id;
   delete from public.dubu_class_evaluations where class_id=v_class_id;
   delete from public.dubu_demo_class_activity where class_id=v_class_id;
   -- 단일 legacy JSON의 특정 학급만 안전하게 분리할 수 없어 유지합니다.
 end if;
 if p_seed_demo then
   insert into public.dubu_demo_class_activity(class_id,group_label,sample_student_count,progress_percent,completed)
   select c.id, v.group_label, v.students, v.progress, v.done
   from public.dubu_classes c
   cross join (values
    ('[예시] 미래직업 탐험대',4,100,true),
    ('[예시] 학교 비교 연구소',3,65,false),
    ('[예시] 나의 진로 설계팀',3,30,false)
   ) as v(group_label,students,progress,done)
   where (p_class_name is null or c.class_name=p_class_name) and c.active=true;
 end if;
 return jsonb_build_object('ok',true,'scope',coalesce(p_class_name,'전체 6개 학급'),'demo_seeded',p_seed_demo,'completed_at',now());
end $$;
revoke all on function public.dubu_teacher_reset_classroom(text,boolean) from public,anon;
grant execute on function public.dubu_teacher_reset_classroom(text,boolean) to authenticated;

-- 10) 예시 학급이 없는 새 DB에서는 자동 생성. 실제 코드로 교체한 뒤 운영하세요.
insert into public.dubu_classes(class_name,join_code_hash) values
 ('1반',encode(gen_random_bytes(32),'hex')),
 ('2반',encode(gen_random_bytes(32),'hex')),
 ('3반',encode(gen_random_bytes(32),'hex')),
 ('4반',encode(gen_random_bytes(32),'hex')),
 ('5반',encode(gen_random_bytes(32),'hex')),
 ('6반',encode(gen_random_bytes(32),'hex'))
on conflict(class_name) do nothing;
insert into public.dubu_demo_class_activity(class_id,group_label,sample_student_count,progress_percent,completed)
select c.id,v.group_label,v.students,v.progress,v.done from public.dubu_classes c
cross join (values
 ('[예시] 미래직업 탐험대',4,100,true),
 ('[예시] 학교 비교 연구소',3,65,false),
 ('[예시] 나의 진로 설계팀',3,30,false)
) as v(group_label,students,progress,done)
where not exists(select 1 from public.dubu_demo_class_activity d where d.class_id=c.id);
