# 두부쌤 진로탐구 플랫폼 — 새 프로젝트 시작 파일

이 패키지는 새 GitHub 저장소와 기존 Supabase 프로젝트를 새로 구성하기 위한 기본 완성본입니다.

## 구성
- `index.html` : 학생용 첫 화면, 학급 등록, 탐구 작성, 탐구관
- `teacher.html` : 교사용 로그인, 학급·모둠·참여 현황·결과물 관리
- `config.js` : Supabase 연결 설정
- `app.js`, `teacher.js` : 화면 기능
- `styles.css` : 반응형 디자인
- `database/01_reset_and_setup.sql` : public 스키마 초기화 및 새 DB 생성 SQL

## 중요: 실행 순서
1. ZIP을 풀고 파일 구성을 확인합니다.
2. Supabase 백업을 먼저 진행합니다.
3. Supabase SQL Editor에서 `database/01_reset_and_setup.sql`을 실행합니다.
4. Supabase Authentication에서 Anonymous Sign-Ins를 활성화합니다.
5. 교사 계정을 Authentication > Users에 생성합니다.
6. 교사 계정 UUID를 SQL Editor에서 다음처럼 등록합니다.
   ```sql
   insert into public.dubu_teachers(user_id)
   values ('교사_AUTH_USER_UUID');
   ```
7. `config.js`에 Project URL과 anon/public key를 입력합니다.
   - Project URL: Supabase > Project Settings > API
   - anon/public key: 같은 화면의 공개 키
   - `service_role` 또는 `secret` 키는 절대 넣지 마세요.
8. 새 GitHub 저장소의 루트에 파일을 업로드하고 GitHub Pages를 활성화합니다.
9. 교사 화면에서 학급을 만들고 각 학급의 모둠을 등록합니다.
10. 학생에게 학급 이름, 모둠, 접속 코드를 안내합니다.

## 데이터 초기화 SQL 주의
SQL 파일은 `public` 스키마에 있는 기존 테이블과 뷰를 삭제한 뒤 새 테이블을 만듭니다. 기존 프로젝트의 다른 앱 데이터가 `public`에 있다면 함께 삭제될 수 있습니다. 실행 전 Supabase 백업을 반드시 받으세요. Supabase의 `auth`, `storage` 내부 스키마는 삭제하지 않습니다.

## 학생 화면 사용법
- 실명 대신 별명을 입력합니다.
- 학생은 학급 접속 코드로 등록합니다.
- 모둠별 탐구 결과를 임시 저장하거나 제출합니다.
- 제출된 작품은 탐구관에 공개됩니다.

## 현재 버전의 범위와 다음 점검
이 패키지는 새 환경 구축을 시작할 수 있는 기본 배포본입니다. 배포 후 반드시 학생/교사 테스트 계정으로 권한과 실제 저장 동작을 확인하세요. 학급별 전체 초기화, CSV 백업/복원, 이미지 첨부는 후속 단계에서 추가하는 것이 안전합니다.
