/*
두부쌤 진로탐구 플랫폼 - 데이터베이스 초기화 및 구축
주의: 아래 초기화 구간은 public 스키마의 기존 테이블/뷰/함수를 삭제합니다.
기존 프로젝트의 다른 앱 데이터도 public 스키마에 있다면 함께 삭제될 수 있습니다.
실행 전 Supabase 백업을 먼저 받으세요.
auth, storage 등 Supabase 내부 스키마는 삭제하지 않습니다.
*/
begin;

-- 이 프로젝트의 새 구축을 위해 public 스키마의 기존 객체를 정리합니다.
do $$
declare r record;
begin
  for r in (select tablename from pg_tables where schemaname='public') loop
    execute format('drop table if exists public.%I cascade', r.tablename);
  end loop;
  for r in (select viewname from pg_views where schemaname='public') loop
    execute format('drop view if exists public.%I cascade', r.viewname);
  end loop;
  for r in (
    select p.oid::regprocedure as signature
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public'
  ) loop
    execute 'drop function if exists ' || r.signature || ' cascade';
  end loop;
end $$;

create extension if not exists pgcrypto;

create table public.dubu_teachers (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.dubu_classes (
  id uuid primary key default gen_random_uuid(),
  class_name text not null unique,
  created_at timestamptz not null default now()
);

create table public.dubu_class_secrets (
  class_id uuid primary key references public.dubu_classes(id) on delete cascade,
  join_code_hash text not null
);

create table public.dubu_teams (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.dubu_classes(id) on delete cascade,
  team_name text not null,
  created_at timestamptz not null default now(),
  unique(class_id, team_name)
);

create table public.dubu_members (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  class_id uuid not null references public.dubu_classes(id) on delete cascade,
  team_id uuid not null references public.dubu_teams(id) on delete cascade,
  student_alias text not null check (char_length(student_alias) between 1 and 20),
  created_at timestamptz not null default now(),
  unique(user_id)
);

create table public.dubu_works (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.dubu_classes(id) on delete cascade,
  team_id uuid not null references public.dubu_teams(id) on delete cascade,
  title text not null,
  content text not null default '',
  status text not null default 'draft' check (status in ('draft','submitted')),
  updated_at timestamptz not null default now(),
  unique(team_id)
);

create index dubu_members_class_idx on public.dubu_members(class_id);
create index dubu_works_class_idx on public.dubu_works(class_id);

create or replace function public.dubu_is_teacher()
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.dubu_teachers where user_id=auth.uid()) $$;

create or replace function public.dubu_set_class_code(p_class_id uuid, p_join_code text)
returns void language plpgsql security definer set search_path=public
as $$
begin
  if not public.dubu_is_teacher() then raise exception '교사 권한이 필요합니다.'; end if;
  if length(trim(coalesce(p_join_code,''))) < 4 then raise exception '접속 코드는 4자 이상이어야 합니다.'; end if;
  insert into public.dubu_class_secrets(class_id,join_code_hash)
    values(p_class_id,crypt(trim(p_join_code),gen_salt('bf')))
    on conflict(class_id) do update set join_code_hash=excluded.join_code_hash;
end $$;

create or replace function public.dubu_student_join(
  p_class_name text, p_team_id uuid, p_join_code text, p_student_alias text
) returns jsonb
language plpgsql security definer set search_path=public
as $$
declare v_class public.dubu_classes; v_team public.dubu_teams; v_member public.dubu_members;
begin
  if auth.uid() is null then raise exception '로그인이 필요합니다.'; end if;
  if length(trim(coalesce(p_student_alias,''))) not between 1 and 20 then
    raise exception '별명은 1~20자로 입력해 주세요.';
  end if;
  select c.* into v_class
    from public.dubu_classes c
    join public.dubu_class_secrets s on s.class_id=c.id
    where c.class_name=trim(p_class_name)
      and s.join_code_hash=crypt(p_join_code, s.join_code_hash);
  if not found then raise exception '학급 정보 또는 접속 코드가 올바르지 않습니다.'; end if;
  select * into v_team from public.dubu_teams where id=p_team_id and class_id=v_class.id;
  if not found then raise exception '선택한 모둠을 확인할 수 없습니다.'; end if;
  insert into public.dubu_members(user_id,class_id,team_id,student_alias)
    values(auth.uid(),v_class.id,v_team.id,trim(p_student_alias))
    on conflict(user_id) do update set class_id=excluded.class_id,team_id=excluded.team_id,
      student_alias=excluded.student_alias
    returning * into v_member;
  return jsonb_build_object('member_id',v_member.id,'class_id',v_member.class_id,'team_id',v_member.team_id);
end $$;

alter table public.dubu_teachers enable row level security;
alter table public.dubu_classes enable row level security;
alter table public.dubu_teams enable row level security;
alter table public.dubu_class_secrets enable row level security;
alter table public.dubu_members enable row level security;
alter table public.dubu_works enable row level security;

create policy teacher_self_read on public.dubu_teachers for select to authenticated using (user_id=auth.uid());
create policy teacher_manage_classes on public.dubu_classes for all to authenticated using (public.dubu_is_teacher()) with check (public.dubu_is_teacher());
create policy public_read_class_names on public.dubu_classes for select to anon, authenticated using (true);
create policy teacher_manage_class_secrets on public.dubu_class_secrets for all to authenticated using (public.dubu_is_teacher()) with check (public.dubu_is_teacher());
create policy teacher_manage_teams on public.dubu_teams for all to authenticated using (public.dubu_is_teacher()) with check (public.dubu_is_teacher());
create policy public_read_teams on public.dubu_teams for select to anon, authenticated using (true);
create policy teacher_read_members on public.dubu_members for select to authenticated using (public.dubu_is_teacher());
create policy student_read_own_member on public.dubu_members for select to authenticated using (user_id=auth.uid());
create policy teacher_manage_works on public.dubu_works for all to authenticated using (public.dubu_is_teacher()) with check (public.dubu_is_teacher());
create policy member_read_submitted_works on public.dubu_works for select to anon, authenticated using (status='submitted');
create policy member_read_own_team_work on public.dubu_works for select to authenticated using (
  exists(select 1 from public.dubu_members m where m.user_id=auth.uid() and m.team_id=dubu_works.team_id)
);
create policy member_insert_team_work on public.dubu_works for insert to authenticated with check (
  exists(select 1 from public.dubu_members m where m.user_id=auth.uid() and m.team_id=dubu_works.team_id
    and m.class_id=dubu_works.class_id)
);
create policy member_update_team_work on public.dubu_works for update to authenticated using (
  exists(select 1 from public.dubu_members m where m.user_id=auth.uid() and m.team_id=dubu_works.team_id)
) with check (
  exists(select 1 from public.dubu_members m where m.user_id=auth.uid() and m.team_id=dubu_works.team_id)
);

grant usage on schema public to anon, authenticated;
grant select (id, class_name, created_at) on public.dubu_classes to anon, authenticated;
grant select on public.dubu_teams, public.dubu_works to anon, authenticated;
grant select on public.dubu_members to authenticated;
grant insert, update on public.dubu_works to authenticated;
grant insert, update, delete on public.dubu_classes, public.dubu_teams, public.dubu_works to authenticated;
grant select, insert, update, delete on public.dubu_class_secrets to authenticated;
grant select on public.dubu_teachers to authenticated;
grant execute on function public.dubu_student_join(text,uuid,text,text) to authenticated;
grant execute on function public.dubu_set_class_code(uuid,text) to authenticated;

commit;

/*
학급 접속 코드는 해시 형태로 별도 테이블에 저장되어 학생에게 노출되지 않습니다.

교사 계정 등록:
1) Supabase Authentication > Users에서 교사 계정을 생성하거나 가입시킵니다.
2) 해당 사용자의 UUID를 복사합니다.
3) SQL Editor에서 아래 쿼리의 UUID를 바꾸어 실행합니다.

insert into public.dubu_teachers(user_id)
values ('교사_AUTH_USER_UUID');

학생 익명 로그인:
Authentication > Providers > Anonymous Sign-Ins 를 활성화하세요.
*/
