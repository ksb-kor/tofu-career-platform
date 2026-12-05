-- Supabase SQL Editor에서 교사 계정으로 실행해 기본 객체를 확인합니다.
select to_regclass('public.dubu_teacher_allowlist') as teacher_allowlist,
       to_regclass('public.dubu_classes') as classes,
       to_regclass('public.dubu_class_memberships') as memberships,
       to_regclass('public.dubu_class_progress') as progress,
       to_regclass('public.dubu_class_dashboard') as dashboard;

select class_name, active
from public.dubu_classes
order by class_name;

select public.is_dubu_teacher() as current_user_is_teacher;

-- 아래 값이 true이고 학급이 6개면 기본 설치 확인 완료입니다.
select count(*) = 6 as six_classes_created from public.dubu_classes;
