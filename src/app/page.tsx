"use client";

import { startTransition, useCallback, useEffect, useMemo, useState } from "react";
import TabNav from "@/components/TabNav";
import LessonCalendar, { MonthHolidays, MonthNav } from "@/components/LessonCalendar";
import CreateCourseSheet from "@/components/CreateCourseSheet";
import MoveLessonSheet from "@/components/MoveLessonSheet";
import LessonFeeCard from "@/components/LessonFeeCard";
import KakaoShareButton from "@/components/KakaoShareButton";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import {
  DEFAULT_COUNT,
  LESSON_TIME,
  currentCourse,
  daysBetween,
  label,
  longLabel,
  parseKey,
  roundMap,
  shortLabel,
  todayKey,
  weekdayText,
  type Attend,
  type LessonCourse,
} from "@/lib/lessons";

const TINTS = [
  "bg-rose-100 text-rose-700",
  "bg-amber-100 text-amber-700",
  "bg-sky-100 text-sky-700",
  "bg-violet-100 text-violet-700",
  "bg-emerald-100 text-emerald-700",
  "bg-orange-100 text-orange-700",
];

function fetchCourses() {
  return supabase
    .from("lesson_courses")
    .select("*, lesson_members(id, course_id, name, attend, created_at)")
    .order("id")
    .order("id", { referencedTable: "lesson_members" });
}

/** 카톡 공유 문구: 기간 · 요일 · 시간, 참여 현황, 확인 전 이름 */
function lessonShareText(c: LessonCourse) {
  const by = (a: Attend) => c.lesson_members.filter((m) => m.attend === a);
  const waiting = by("확인 전");
  const lines = [
    `[삼양클럽 레슨] ${shortLabel(c.lesson_dates[0])} ~ ${shortLabel(c.lesson_dates[c.lesson_dates.length - 1])}`,
    `매주 ${weekdayText(c.weekdays)} ${LESSON_TIME} · ${c.lesson_dates.length}회`,
    `참여 ${by("참여").length}명 · 확인 전 ${waiting.length}명 · 불참 ${by("불참").length}명`,
  ];
  if (waiting.length) lines.push(`확인 전: ${waiting.map((m) => m.name).join(", ")}`);
  lines.push(waiting.length ? "참여 / 불참을 눌러 주세요 🙏" : "");
  return lines.filter(Boolean).join("\n");
}

function friendlyError(message: string) {
  if (message.includes("Could not find the table")) {
    return "레슨 표가 아직 Supabase 에 없어요. SQL Editor 에서 supabase/schema.sql 의 레슨 부분을 실행해 주세요.";
  }
  return message;
}

export default function LessonsPage() {
  // 오늘 날짜는 브라우저에서만 정한다 (Next 16: 렌더 중 new Date() 금지)
  const [today, setToday] = useState<string | null>(null);
  const [view, setView] = useState<{ y: number; m: number } | null>(null);
  const [courses, setCourses] = useState<LessonCourse[]>([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [adding, setAdding] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [moving, setMoving] = useState<{ course: LessonCourse; date: string } | null>(null);

  const applyResult = useCallback((res: Awaited<ReturnType<typeof fetchCourses>>) => {
    if (res.error) setError(friendlyError(res.error.message));
    else {
      setError(null);
      setCourses(res.data as LessonCourse[]);
    }
    setLoading(false);
  }, []);

  const load = useCallback(() => fetchCourses().then(applyResult), [applyResult]);

  useEffect(() => {
    startTransition(() => {
      const t = todayKey();
      const d = parseKey(t);
      setToday(t);
      setView({ y: d.getFullYear(), m: d.getMonth() });
    });
    if (isSupabaseConfigured) fetchCourses().then(applyResult);
  }, [applyResult]);

  const rounds = useMemo(() => roundMap(courses), [courses]);
  const course = today && courses.length ? currentCourse(courses, today) : undefined;
  // 레슨 인원 · 레슨비는 가장 최근에 등록한 묶음 기준 (다음 레슨을 미리 등록하면 그 명단을 바로 확인)
  const memberCourse = today && courses.length ? courses[courses.length - 1] : undefined;
  const next = today ? Object.keys(rounds).sort().find((d) => d >= today) : undefined;
  const left = today && next ? daysBetween(today, next) : null;

  async function addMember(e: React.FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n || !memberCourse) return;
    if (memberCourse.lesson_members.some((m) => m.name === n)) {
      alert(`${n} 님은 이미 있어요`);
      return;
    }
    setAdding(true);
    const { error } = await supabase.from("lesson_members").insert({ course_id: memberCourse.id, name: n });
    setAdding(false);
    if (error) {
      setError(error.code === "23505" ? `${n} 님은 이미 있어요` : error.message);
      return;
    }
    setName("");
    void load();
  }

  async function setAttend(id: number, attend: Attend) {
    // 화면 먼저 바꾸고 저장
    setCourses((prev) =>
      prev.map((c) => ({ ...c, lesson_members: c.lesson_members.map((m) => (m.id === id ? { ...m, attend } : m)) })),
    );
    const { error } = await supabase.from("lesson_members").update({ attend }).eq("id", id);
    if (error) {
      setError(friendlyError(error.message));
      alert(`저장하지 못했어요.\n${friendlyError(error.message)}`);
    }
    void load();
  }

  async function removeMember(id: number, n: string) {
    if (!confirm(`${n} 님을 레슨 인원에서 뺄까요?`)) return;
    const { error } = await supabase.from("lesson_members").delete().eq("id", id);
    if (error) setError(error.message);
    void load();
  }

  async function saveCourse(weekdays: number[], dates: string[]) {
    setSaving(true);
    const { error } = await supabase.from("lesson_courses").insert({
      weekdays,
      lesson_count: dates.length,
      lesson_dates: dates,
      // 레슨비 · 계좌는 DB 가 가장 최근 묶음 값을 자동으로 이어받는다 (수정은 /admin)
    });
    setSaving(false);
    if (error) {
      setError(friendlyError(error.message));
      alert(`등록하지 못했어요.\n${friendlyError(error.message)}`);
      return;
    }
    setSheetOpen(false);
    const f = parseKey(dates[0]);
    setView({ y: f.getFullYear(), m: f.getMonth() });
    void load();
  }

  async function saveMove(courseId: number, newDates: string[]) {
    setSaving(true);
    const { error } = await supabase.from("lesson_courses").update({ lesson_dates: newDates }).eq("id", courseId);
    setSaving(false);
    if (error) {
      setError(friendlyError(error.message));
      alert(`옮기지 못했어요.\n${friendlyError(error.message)}`);
      return;
    }
    setMoving(null);
    void load();
  }

  function pickLesson(date: string) {
    const c = courses.find((x) => x.lesson_dates.includes(date));
    if (c) setMoving({ course: c, date });
  }

  // 등록 시트 기본값: 가장 최근 묶음의 요일 · 횟수, 그 묶음이 끝난 다음 달부터
  const latest = courses[courses.length - 1];
  const sheetMonth = latest ? latest.lesson_dates[latest.lesson_dates.length - 1] : today;

  return (
    <>
      <main className="mx-auto w-full max-w-md px-4 min-[380px]:px-6 pb-36 pt-8">
        <TabNav />

        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-zinc-400">Samyang Badminton</p>
        <h1 className="mt-2 text-[34px] font-bold leading-tight tracking-tight">레슨</h1>
        <p className="mt-1 text-[17px] text-zinc-500">
          {course ? `매주 ${weekdayText(course.weekdays)}요일 · ` : ""}
          {LESSON_TIME}
        </p>

        {!isSupabaseConfigured && (
          <p className="mt-6 rounded-2xl bg-rose-50 p-4 text-[15px] text-rose-700">
            Supabase 설정이 없습니다. <code>.env.local</code> 에 URL 과 키를 넣어 주세요.
          </p>
        )}
        {error && <p className="mt-6 rounded-2xl bg-rose-50 p-4 text-[15px] text-rose-700">오류: {error}</p>}

        {loading || !today || !view ? (
          <p className="mt-16 text-center text-zinc-400">불러오는 중…</p>
        ) : (
          <>
            {/* 다음 레슨 */}
            <section className="mt-10">
              {next && course ? (
                <>
                  <div className="flex items-baseline justify-between">
                    <p className="text-[15px] font-medium text-teal-700">
                      {left === 0 ? "오늘" : left === 1 ? "내일" : `${left}일 뒤`} · 다음 레슨
                    </p>
                    <p className="text-[15px] tabular-nums text-zinc-400">
                      {rounds[next]} / {course.lesson_dates.length}회
                    </p>
                  </div>
                  <p className="mt-2 text-[32px] font-bold leading-tight tracking-tight min-[380px]:text-[40px]">{longLabel(next)}</p>
                  <div className="mt-6 flex gap-1">
                    {course.lesson_dates.map((d) => (
                      <span
                        key={d}
                        className={`h-1.5 flex-1 rounded-full ${
                          d < today ? "bg-zinc-900" : d === next ? "bg-teal-600" : "bg-zinc-200"
                        }`}
                      />
                    ))}
                  </div>
                </>
              ) : (
                <div className="rounded-3xl bg-zinc-50 px-6 py-8 text-center">
                  <p className="text-xl font-semibold">예정된 레슨이 없어요</p>
                  <p className="mt-1 text-[15px] text-zinc-500">아래 [새 레슨 등록]을 눌러 주세요</p>
                </div>
              )}
            </section>

            {/* 레슨비 · 계좌 */}
            {memberCourse && (
              <section className="mt-8">
                <LessonFeeCard fee={memberCourse.lesson_fee} account={memberCourse.bank_account} />
              </section>
            )}

            <div className="my-10 h-px bg-zinc-100" />

            {/* 달력 */}
            <section>
              <div className="mb-4">
                <MonthNav year={view.y} month={view.m} onChange={(y, m) => setView({ y, m })} />
              </div>
              <LessonCalendar
                year={view.y}
                month={view.m}
                rounds={rounds}
                today={today}
                onPick={pickLesson}
                pickable={(d) => d in rounds}
              />
              <MonthHolidays year={view.y} month={view.m} />
              {Object.keys(rounds).length > 0 && (
                <p className="mt-2 text-[13px] text-zinc-400">레슨 날짜를 누르면 다른 날로 옮길 수 있어요.</p>
              )}
            </section>

            {/* 레슨 인원 */}
            {memberCourse && (
              <>
                <div className="my-10 h-px bg-zinc-100" />
                <section>
                  <div className="mb-4 flex items-baseline justify-between">
                    <h2 className="text-xl font-bold tracking-tight">
                      레슨 인원{" "}
                      <span className="tabular-nums text-teal-700">
                        {memberCourse.lesson_members.filter((m) => m.attend === "참여").length}명
                      </span>
                    </h2>
                    <span className="text-[14px] tabular-nums text-zinc-400">
                      {(["확인 전", "불참"] as Attend[])
                        .map((a) => [a, memberCourse.lesson_members.filter((m) => m.attend === a).length] as const)
                        .filter(([, n]) => n > 0)
                        .map(([a, n]) => `${a} ${n}`)
                        .join(" · ")}
                    </span>
                  </div>
                  <p className="-mt-2 mb-3 text-[14px] text-zinc-400">
                    {label(memberCourse.lesson_dates[0])} ~ {label(memberCourse.lesson_dates[memberCourse.lesson_dates.length - 1])} 레슨
                  </p>
                  {memberCourse.lesson_members.some((m) => m.attend === "확인 전") && (
                    <p className="mb-3 rounded-2xl bg-amber-50 px-4 py-3 text-[15px] text-amber-900">
                      지난 레슨 인원을 가져왔어요. 이번에도 하는지 <b>참여 / 불참</b>을 눌러 주세요.
                    </p>
                  )}
                  <form
                    onSubmit={addMember}
                    className="mb-2 flex items-center rounded-full border border-zinc-200 bg-zinc-50 py-1.5 pl-5 pr-1.5 focus-within:border-zinc-900 focus-within:bg-white"
                  >
                    <input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="이름을 입력하세요"
                      className="min-w-0 flex-1 bg-transparent text-lg placeholder:text-zinc-400 focus:outline-none"
                    />
                    <button
                      disabled={adding || !name.trim()}
                      className="rounded-full bg-teal-700 px-5 py-2.5 text-[15px] font-semibold text-white disabled:opacity-40"
                    >
                      추가
                    </button>
                  </form>
                  {memberCourse.lesson_members.length === 0 ? (
                    <p className="py-6 text-center text-[15px] text-zinc-400">아직 등록된 인원이 없어요</p>
                  ) : (
                    <ul className="divide-y divide-zinc-100">
                      {memberCourse.lesson_members.map((m, i) => (
                        <li key={m.id} className={`flex items-center gap-3 py-3.5 ${m.attend === "불참" ? "opacity-50" : ""}`}>
                          <span
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[17px] font-semibold ${
                              TINTS[i % TINTS.length]
                            }`}
                          >
                            {m.name.length >= 2 ? m.name.slice(-2, -1) : m.name}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className={`truncate text-lg font-medium ${m.attend === "불참" ? "line-through" : ""}`}>{m.name}</p>
                            {m.attend === "확인 전" && <p className="text-[13px] font-medium text-amber-600">확인 전</p>}
                            {m.attend === "불참" && <p className="text-[13px] font-medium text-rose-600">불참</p>}
                          </div>
                          {m.attend === "확인 전" ? (
                            // 확인 전: 참여 / 불참 중 하나를 누르면 정해짐
                            <div className="flex shrink-0 gap-1">
                              <button
                                onClick={() => setAttend(m.id, "참여")}
                                className="rounded-full bg-teal-700 px-3 py-2 text-[14px] font-semibold text-white"
                              >
                                참여
                              </button>
                              <button
                                onClick={() => setAttend(m.id, "불참")}
                                className="rounded-full border border-rose-200 bg-rose-50 px-3 py-2 text-[14px] font-semibold text-rose-600"
                              >
                                불참
                              </button>
                            </div>
                          ) : (
                            // 정해진 뒤: [변경] 을 누르면 다시 확인 전으로 (버튼이 다시 나옴)
                            <button
                              onClick={() => setAttend(m.id, "확인 전")}
                              className="shrink-0 rounded-full px-3 py-2 text-[14px] text-zinc-400 hover:bg-zinc-100"
                            >
                              변경
                            </button>
                          )}
                          <button
                            onClick={() => removeMember(m.id, m.name)}
                            className="flex h-9 w-7 shrink-0 items-center justify-center rounded-full text-zinc-300 hover:text-rose-600"
                            aria-label={`${m.name} 빼기`}
                          >
                            ✕
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-6">
                    <KakaoShareButton
                      label="카톡으로 참여 확인 보내기"
                      makeText={() => lessonShareText(memberCourse)}
                      path="/"
                      buttonTitle="참여 여부 누르기"
                    />
                  </div>
                </section>
              </>
            )}
          </>
        )}
      </main>

      <div className="fixed inset-x-0 bottom-0 bg-gradient-to-t from-white via-white to-white/0 px-4 min-[380px]:px-6 pb-6 pt-10">
        <button
          onClick={() => setSheetOpen(true)}
          disabled={!today || !isSupabaseConfigured}
          className="mx-auto block w-full max-w-md rounded-full bg-zinc-900 py-4 text-lg font-semibold text-white shadow-lg shadow-zinc-900/20 disabled:opacity-40"
        >
          새 레슨 등록
        </button>
      </div>

      {moving && today && (
        <MoveLessonSheet
          course={moving.course}
          from={moving.date}
          today={today}
          saving={saving}
          onSave={(dates) => saveMove(moving.course.id, dates)}
          onClose={() => setMoving(null)}
        />
      )}

      {sheetOpen && today && (
        <CreateCourseSheet
          today={today}
          initialWeekdays={latest?.weekdays ?? []}
          initialCount={latest?.lesson_count ?? DEFAULT_COUNT}
          initialMonth={sheetMonth ?? today}
          saving={saving}
          onSave={saveCourse}
          onClose={() => setSheetOpen(false)}
        />
      )}
    </>
  );
}
