"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { checkAdmin, deleteCourse, deleteLessonDate, login, logout, updateCourseFee } from "./actions";
import { supabase } from "@/lib/supabase";
import { label, shortLabel, weekdayText, type LessonCourse } from "@/lib/lessons";

type Course = Omit<LessonCourse, "lesson_members"> & { lesson_members: { id: number }[] };

const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;

export default function AdminPage() {
  const [admin, setAdmin] = useState<boolean | null>(null); // null = 확인 중

  useEffect(() => {
    checkAdmin().then(setAdmin);
  }, []);

  return (
    <main className="mx-auto w-full max-w-md px-4 min-[380px]:px-6 pb-24 pt-10">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-zinc-400">Samyang Badminton</p>
        <Link href="/" className="text-[15px] text-zinc-500 underline-offset-4 hover:underline">
          레슨 화면으로
        </Link>
      </div>
      <h1 className="mt-2 text-[34px] font-bold leading-tight tracking-tight">관리자</h1>

      {admin === null ? (
        <p className="mt-16 text-center text-zinc-400">확인 중…</p>
      ) : admin ? (
        <AdminHome
          onLogout={async () => {
            await logout();
            setAdmin(false);
          }}
        />
      ) : (
        <LoginForm onDone={() => setAdmin(true)} />
      )}
    </main>
  );
}

function LoginForm(props: { onDone: () => void }) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await login(password);
    setBusy(false);
    if (res.ok) props.onDone();
    else setError(res.error);
  }

  return (
    <form onSubmit={submit} className="mt-10 space-y-3">
      <p className="text-[17px] text-zinc-500">관리자 비밀번호를 입력해 주세요.</p>
      <input
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        autoFocus
        placeholder="비밀번호"
        className="w-full rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3.5 text-lg focus:border-zinc-900 focus:bg-white focus:outline-none"
      />
      {error && <p className="text-[15px] text-rose-600">{error}</p>}
      <button
        disabled={busy || !password}
        className="w-full rounded-full bg-zinc-900 py-4 text-lg font-semibold text-white disabled:opacity-30"
      >
        {busy ? "확인 중…" : "로그인"}
      </button>
    </form>
  );
}

function AdminHome(props: { onLogout: () => void }) {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const applyResult = useCallback((res: { data: unknown; error: { message: string } | null }) => {
    if (res.error) setError(res.error.message);
    else setCourses(res.data as Course[]);
    setLoading(false);
  }, []);

  const fetchCourses = useCallback(
    () => supabase.from("lesson_courses").select("*, lesson_members(id)").order("id", { ascending: false }).then(applyResult),
    [applyResult],
  );

  useEffect(() => {
    supabase.from("lesson_courses").select("*, lesson_members(id)").order("id", { ascending: false }).then(applyResult);
  }, [applyResult]);

  return (
    <>
      <div className="mt-2 flex items-center justify-between">
        <p className="text-[17px] text-zinc-500">레슨비 · 입금 계좌 · 레슨 삭제</p>
        <button onClick={props.onLogout} className="rounded-full bg-zinc-100 px-4 py-2 text-[15px] text-zinc-600">
          로그아웃
        </button>
      </div>

      <p className="mt-6 rounded-2xl bg-teal-50 px-4 py-3 text-[14px] leading-relaxed text-teal-900">
        레슨 화면에는 <b>지금 진행 중인 레슨</b>의 금액 · 계좌가 보여요. 새 레슨을 등록하면 <b>가장 최근 레슨</b>의 금액 ·
        계좌를 그대로 이어받아요.
      </p>

      {error && <p className="mt-6 rounded-2xl bg-rose-50 p-4 text-[15px] text-rose-700">오류: {error}</p>}

      {loading ? (
        <p className="mt-16 text-center text-zinc-400">불러오는 중…</p>
      ) : courses.length === 0 ? (
        <p className="mt-16 text-center text-zinc-400">등록된 레슨이 없어요. 레슨 화면에서 먼저 등록해 주세요.</p>
      ) : (
        <ul className="mt-6 space-y-4">
          {courses.map((c, i) => (
            <li key={c.id} className="rounded-3xl border border-zinc-100 p-4">
              <CourseFeeForm course={c} latest={i === 0} onSaved={fetchCourses} />
              <CourseDelete course={c} onDeleted={fetchCourses} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function CourseFeeForm(props: { course: Course; latest: boolean; onSaved: () => void }) {
  const { course } = props;
  const [feeText, setFeeText] = useState(course.lesson_fee != null ? String(course.lesson_fee) : "");
  const [account, setAccount] = useState(course.bank_account ?? "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const digits = feeText.replace(/[^0-9]/g, "");
  const fee = digits ? Number(digits) : null;
  const changed = fee !== course.lesson_fee || (account.trim() || null) !== course.bank_account;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    const res = await updateCourseFee(course.id, fee, account);
    setBusy(false);
    if (res.ok) {
      setMessage({ ok: true, text: "저장했어요" });
      props.onSaved();
    } else setMessage({ ok: false, text: res.error });
  }

  const dates = course.lesson_dates;
  return (
    <form onSubmit={save}>
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <p className="text-[17px] font-semibold">
          {label(dates[0])} ~ {label(dates[dates.length - 1])}
        </p>
        {props.latest && <span className="shrink-0 rounded-full bg-teal-700 px-2.5 py-1 text-[12px] font-semibold text-white">최근</span>}
      </div>
      <p className="-mt-2 mb-3 text-[14px] text-zinc-400">
        매주 {weekdayText(course.weekdays)} · {dates.length}회
      </p>
      <label className="block">
        <span className="mb-1 block text-[14px] text-zinc-500">레슨비 (원)</span>
        <input
          value={feeText}
          onChange={(e) => setFeeText(e.target.value)}
          inputMode="numeric"
          placeholder="예: 150000"
          className="w-full rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-lg tabular-nums focus:border-zinc-900 focus:bg-white focus:outline-none"
        />
        {fee != null && <span className="mt-1 block text-[14px] text-teal-700">{won(fee)}</span>}
      </label>
      <label className="mt-3 block">
        <span className="mb-1 block text-[14px] text-zinc-500">입금 계좌</span>
        <input
          value={account}
          onChange={(e) => setAccount(e.target.value)}
          placeholder="예: 카카오뱅크 3333-01-1234567 홍길동"
          className="w-full rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-lg focus:border-zinc-900 focus:bg-white focus:outline-none"
        />
      </label>
      <div className="mt-3 flex items-center gap-3">
        <button
          disabled={busy || !changed}
          className="rounded-full bg-zinc-900 px-6 py-3 text-[16px] font-semibold text-white disabled:opacity-30"
        >
          {busy ? "저장 중…" : "저장"}
        </button>
        {message && <span className={`text-[15px] ${message.ok ? "text-teal-700" : "text-rose-600"}`}>{message.text}</span>}
      </div>
    </form>
  );
}

/** 레슨 삭제: 날짜 칩의 ✕ = 그날 하루만 빼기, [묶음 삭제] = 묶음 통째로 (인원 · 참여 여부 포함) */
function CourseDelete(props: { course: Course; onDeleted: () => void }) {
  const { course } = props;
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dates = course.lesson_dates;

  async function run(fn: () => Promise<{ ok: true } | { ok: false; error: string }>) {
    setBusy(true);
    setError(null);
    const res = await fn();
    setBusy(false);
    if (res.ok) props.onDeleted();
    else setError(res.error);
  }

  function removeDay(d: string, round: number) {
    if (dates.length === 1) {
      setError("마지막 하루는 뺄 수 없어요. 아래 [묶음 삭제]를 눌러 주세요.");
      return;
    }
    if (!confirm(`${round}회 ${label(d)} 레슨을 뺄까요?\n${dates.length}회 → ${dates.length - 1}회가 되고, 뒤 회차가 하나씩 당겨져요.`)) return;
    void run(() => deleteLessonDate(course.id, d));
  }

  function removeCourse() {
    const people = course.lesson_members.length;
    const msg =
      `${label(dates[0])} ~ ${label(dates[dates.length - 1])} 레슨 ${dates.length}회를 통째로 삭제할까요?` +
      (people ? `\n레슨 인원 ${people}명과 참여 여부도 같이 지워져요.` : "") +
      "\n되돌릴 수 없어요.";
    if (!confirm(msg)) return;
    void run(() => deleteCourse(course.id));
  }

  return (
    <div className="mt-4 border-t border-zinc-100 pt-3">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="text-[15px] text-zinc-500 underline-offset-4 hover:underline"
      >
        {open ? "레슨 삭제 닫기" : "레슨 삭제…"}
      </button>
      {open && (
        <div className="mt-3">
          <p className="mb-2 text-[14px] text-zinc-500">취소된 날의 ✕ 를 누르면 그날만 빠져요.</p>
          <div className="flex flex-wrap gap-1.5">
            {dates.map((d, i) => (
              <span key={d} className="flex items-center gap-1 rounded-full bg-zinc-100 py-1 pl-3 pr-1 text-[14px] tabular-nums">
                <span className="text-zinc-400">{i + 1}회</span> {shortLabel(d)}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => removeDay(d, i + 1)}
                  className="flex h-6 w-6 items-center justify-center rounded-full text-zinc-400 hover:bg-rose-100 hover:text-rose-600 disabled:opacity-30"
                  aria-label={`${i + 1}회 ${label(d)} 빼기`}
                >
                  ✕
                </button>
              </span>
            ))}
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={removeCourse}
            className="mt-4 w-full rounded-full border border-rose-200 bg-rose-50 py-3 text-[15px] font-semibold text-rose-600 disabled:opacity-30"
          >
            {busy ? "삭제 중…" : "묶음 삭제 (전체)"}
          </button>
          {error && <p className="mt-2 text-[14px] text-rose-600">{error}</p>}
        </div>
      )}
    </div>
  );
}
