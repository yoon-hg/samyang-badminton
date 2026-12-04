# badminton

배드민턴 라켓 줄매기 접수 · 관리와 레슨 일정을 다루는 프로젝트.

## 주요 기능 (예정)

- **줄매기**: 라켓 접수, 스트링 종류 · 텐션 기록, 작업 상태(접수 → 작업 중 → 완료 → 수령), 고객별 이력
- **레슨 일정**: 강사 · 코트 · 시간대 예약, 수강생 관리, 일정 변경 · 취소

## 현재 구현 (1단계: 줄매기 접수)

클럽 사람들이 로그인 없이 링크만으로 쓰는 접수 화면. 줄은 외부 가게에서 매고, 여기서는 접수와 상태만 관리한다.

- 접수: 이름, 라켓, 스트링, 텐션, 메모
- 상태: 접수 → 가게에 맡김 → 작업 완료 → 수령
- 이름·라켓 검색, 상태별 필터

> 로그인이 없어서 링크를 아는 사람은 누구나 보고 고칠 수 있다. 연락처 같은 개인정보는 넣지 않는다.

기술: Next.js + Supabase(DB) + Vercel(배포)

## 처음 설정

1. **Supabase**: 새 프로젝트 생성 → SQL Editor 에 `supabase/schema.sql` 붙여넣고 Run
2. **환경변수**: `.env.local.example` 을 `.env.local` 로 복사하고 Project Settings > API 의 URL · anon key 입력
3. **로컬 실행**: `npm install` → `npm run dev` → http://localhost:3000
4. **배포**: Vercel 에서 이 저장소 Import → Environment Variables 에 위 두 값 입력 → Deploy → 링크를 단톡방에 공유
