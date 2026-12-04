-- 줄매기 접수: 이름 · 개수 · 메모 + 입금 여부
-- Supabase 대시보드 > SQL Editor 에 붙여넣고 Run 하면 됩니다.

-- (2026-12-04) 예전 구조(라켓 · 스트링 · 텐션 · 상태)에서 바꿀 때는 한 번만 drop table stringing_orders; 를 먼저 실행했음.
-- 이 파일은 여러 번 실행해도 데이터가 지워지지 않게 둔다.
create table if not exists stringing_orders (
  id          bigint generated always as identity primary key,
  name        text not null check (length(trim(name)) > 0),   -- 맡긴 사람
  quantity    smallint not null default 1 check (quantity between 1 and 20),  -- 라켓 개수
  memo        text,
  paid        boolean not null default false,                -- 입금 여부
  created_at  timestamptz not null default now()
);

-- 진행 상태 (2026-12-04 추가). 이미 있는 표에도 칸이 생기도록 alter 로 둔다.
alter table stringing_orders add column if not exists status text not null default '맡기기 전';
alter table stringing_orders drop constraint if exists stringing_orders_status_check;
alter table stringing_orders add constraint stringing_orders_status_check
  check (status in ('맡기기 전', '가게 맡김', '가게 완료', '회수 전', '회수 완료'));

-- 로그인 없이 쓰기 때문에, 링크를 아는 사람은 누구나 보고·등록·수정·삭제할 수 있게 엽니다.
alter table stringing_orders enable row level security;

drop policy if exists "anyone can read"   on stringing_orders;
drop policy if exists "anyone can insert" on stringing_orders;
drop policy if exists "anyone can update" on stringing_orders;
drop policy if exists "anyone can delete" on stringing_orders;

create policy "anyone can read"   on stringing_orders for select using (true);
create policy "anyone can insert" on stringing_orders for insert with check (true);
create policy "anyone can update" on stringing_orders for update using (true) with check (true);
create policy "anyone can delete" on stringing_orders for delete using (true);

grant select, insert, update, delete on stringing_orders to anon, authenticated;

-- ─────────────────────────────────────────────
-- 레슨 (요일 2개 · 횟수 · 시작일로 묶음 등록 + 레슨 인원)
-- ─────────────────────────────────────────────

-- 예전 시안용 표. 쓰지 않으므로 지웁니다.
drop table if exists lessons;

-- 레슨 묶음: 한 번 등록할 때 하나. 날짜는 등록할 때 계산해서 그대로 저장합니다.
create table if not exists lesson_courses (
  id            bigint generated always as identity primary key,
  weekdays      smallint[] not null check (cardinality(weekdays) = 2),   -- 레슨 요일 (0=일 … 6=토)
  lesson_count  smallint not null check (lesson_count between 1 and 30), -- 횟수
  lesson_dates  date[] not null,                                         -- 1회 ~ N회 날짜
  created_at    timestamptz not null default now(),
  check (cardinality(lesson_dates) = lesson_count)
);

-- 레슨비 · 입금 계좌 (2026-12-04 추가). 새 묶음은 앱에서 지난 묶음 값을 이어받는다.
alter table lesson_courses add column if not exists lesson_fee integer check (lesson_fee >= 0);  -- 원
alter table lesson_courses add column if not exists bank_account text;                         -- 예: 카카오뱅크 3333-01-1234567 홍길동

-- 레슨 인원: 묶음마다 따로
create table if not exists lesson_members (
  id         bigint generated always as identity primary key,
  course_id  bigint not null references lesson_courses (id) on delete cascade,
  name       text not null check (length(trim(name)) > 0),
  created_at timestamptz not null default now(),
  unique (course_id, name)
);
create index if not exists lesson_members_course_idx on lesson_members (course_id);

-- 로그인 없이 쓰므로 링크를 아는 사람은 누구나 보고 · 등록 · 삭제할 수 있게 엽니다.
alter table lesson_courses enable row level security;
alter table lesson_members enable row level security;

drop policy if exists "anyone can read"   on lesson_courses;
drop policy if exists "anyone can insert" on lesson_courses;
drop policy if exists "anyone can delete" on lesson_courses;
drop policy if exists "anyone can update" on lesson_courses;
create policy "anyone can read"   on lesson_courses for select using (true);
create policy "anyone can insert" on lesson_courses for insert with check (true);
create policy "anyone can delete" on lesson_courses for delete using (true);
create policy "anyone can update" on lesson_courses for update using (true) with check (true);  -- 날짜 옮기기

drop policy if exists "anyone can read"   on lesson_members;
drop policy if exists "anyone can insert" on lesson_members;
drop policy if exists "anyone can delete" on lesson_members;
create policy "anyone can read"   on lesson_members for select using (true);
create policy "anyone can insert" on lesson_members for insert with check (true);
create policy "anyone can delete" on lesson_members for delete using (true);

grant select, insert, update, delete on lesson_courses to anon, authenticated;
grant select, insert, delete on lesson_members to anon, authenticated;

-- ─────────────────────────────────────────────
-- 레슨비 · 계좌는 어드민 페이지(/admin, 서버의 secret key)에서만 수정 (2026-12-04)
-- 앱(anon 키)은 레슨 등록 · 날짜 옮기기에 필요한 칸만 쓸 수 있게 칸 단위로 권한을 준다.
-- ─────────────────────────────────────────────
revoke insert, update on lesson_courses from anon, authenticated;
grant insert (weekdays, lesson_count, lesson_dates) on lesson_courses to anon, authenticated;
grant update (lesson_dates) on lesson_courses to anon, authenticated;

-- 새 레슨 묶음은 가장 최근 묶음의 레슨비 · 계좌를 자동으로 이어받는다.
create or replace function lesson_courses_inherit_fee() returns trigger
language plpgsql as $$
begin
  select c.lesson_fee, c.bank_account into new.lesson_fee, new.bank_account
    from lesson_courses c order by c.id desc limit 1;
  return new;
end $$;

drop trigger if exists lesson_courses_inherit_fee on lesson_courses;
create trigger lesson_courses_inherit_fee before insert on lesson_courses
  for each row execute function lesson_courses_inherit_fee();

-- ─────────────────────────────────────────────
-- 레슨 인원 참여 여부 (2026-12-04)
-- 새 레슨 묶음을 등록하면 바로 앞 묶음의 인원(불참 제외)을 "확인 전" 으로 가져온다.
-- ─────────────────────────────────────────────
alter table lesson_members add column if not exists attend text not null default '참여';
alter table lesson_members drop constraint if exists lesson_members_attend_check;
alter table lesson_members add constraint lesson_members_attend_check
  check (attend in ('확인 전', '참여', '불참'));

drop policy if exists "anyone can update" on lesson_members;
create policy "anyone can update" on lesson_members for update using (true) with check (true);
grant update (attend) on lesson_members to anon, authenticated;

create or replace function lesson_courses_copy_members() returns trigger
language plpgsql as $$
begin
  insert into lesson_members (course_id, name, attend)
  select new.id, m.name, '확인 전'
    from lesson_members m
   where m.course_id = (select max(c.id) from lesson_courses c where c.id < new.id)
     and m.attend <> '불참'
   order by m.id;
  return new;
end $$;

drop trigger if exists lesson_courses_copy_members on lesson_courses;
create trigger lesson_courses_copy_members after insert on lesson_courses
  for each row execute function lesson_courses_copy_members();

-- ─────────────────────────────────────────────
-- 레슨 삭제는 어드민 페이지(/admin, 서버의 secret key)에서만 (2026-12-04)
-- 묶음 삭제 · 하루 빼기 모두 어드민. 앱(anon 키)은 레슨 묶음을 지울 수 없다.
-- (레슨 인원 빼기 ✕ 는 앱에서 그대로 가능)
-- ─────────────────────────────────────────────
drop policy if exists "anyone can delete" on lesson_courses;
revoke delete on lesson_courses from anon, authenticated;
