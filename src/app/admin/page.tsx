"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { checkAdmin, login, logout, updateCourseFee } from "./actions";
import { supabase } from "@/lib/supabase";
import { label, weekdayText, type LessonCourse } from "@/lib/lessons";

type Course = Omit<LessonCourse, "lesson_members">;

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
    () => supabase.from("lesson_courses").select("*").order("id", { ascending: false }).then(applyResult),
    [applyResult],
  );

  useEffect(() => {
    supabase.from("lesson_courses").select("*").order("id", { ascending: false }).then(applyResult);
  }, [applyResult]);

  return (
    <>
      <div className="mt-2 flex items-center justify-between">
        <p className="text-[17px] text-zinc-500">레슨비 · 입금 계좌</p>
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
            <li key={c.id}>
              <CourseFeeForm course={c} latest={i === 0} onSaved={fetchCourses} />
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
    <form onSubmit={save} className="rounded-3xl border border-zinc-100 p-4">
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
