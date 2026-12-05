-- 1~6반 접속 코드 설정
-- 실행하기 전에 아래 6개 코드를 반드시 서로 다른 긴 비밀번호로 바꾸세요.
-- 권장: 16자 이상, 영문 대소문자+숫자+기호 조합. 이 SQL 파일은 학생에게 공개하지 마세요.
-- 실행 후 실제 학생에게는 각 반의 코드만 별도로 전달합니다.

insert into public.dubu_classes(class_name, join_code_hash, active) values
('1반', encode(digest('CHANGE-THIS-CLASS1-CODE-2026!', 'sha256'), 'hex'), true),
('2반', encode(digest('CHANGE-THIS-CLASS2-CODE-2026!', 'sha256'), 'hex'), true),
('3반', encode(digest('CHANGE-THIS-CLASS3-CODE-2026!', 'sha256'), 'hex'), true),
('4반', encode(digest('CHANGE-THIS-CLASS4-CODE-2026!', 'sha256'), 'hex'), true),
('5반', encode(digest('CHANGE-THIS-CLASS5-CODE-2026!', 'sha256'), 'hex'), true),
('6반', encode(digest('CHANGE-THIS-CLASS6-CODE-2026!', 'sha256'), 'hex'), true)
on conflict (class_name) do update
set join_code_hash = excluded.join_code_hash, active = true;
