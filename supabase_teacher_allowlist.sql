-- 교사 계정이 Supabase Authentication > Users에 먼저 생성되어 있어야 합니다.
-- 제공된 UID가 해당 프로젝트의 실제 Auth user ID인지 확인한 뒤 실행하세요.
insert into public.dubu_teacher_allowlist(user_id)
select id
from auth.users
where id = '3e499c7d-71b3-4ab6-8c98-8f19be3be79a'::uuid
on conflict (user_id) do nothing;

-- 아래 결과가 1행이면 등록 성공, 0행이면 해당 UID의 Auth 사용자가 아직 없습니다.
select user_id, created_at
from public.dubu_teacher_allowlist
where user_id = '3e499c7d-71b3-4ab6-8c98-8f19be3be79a'::uuid;
