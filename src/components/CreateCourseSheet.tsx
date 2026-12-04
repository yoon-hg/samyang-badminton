"use client";

import { useState } from "react";
import LessonCalendar, { MonthHolidays, MonthNav } from "@/components/LessonCalendar";
import { HOLIDAYS } from "@/lib/holidays";
import { DOW, MAX_COUNT, label, makeDates, parseKey, shortLabel, weekdayText } from "@/lib/lessons";

/** 새 레슨 등록: ① 요일 2개 → ② 횟수 → ③ 첫 날짜 */
export default function CreateCourseSheet(props: {
  today: string;
  initialWeekdays: number[];
  initialCount: number;
  initialMonth: string; // 달력을 처음 보여줄 날짜 "YYYY-MM-DD"
  saving: boolean;
  onSave: (weekdays: number[], dates: string[]) => void;
  onClose: () => void;
}) {
  const start = parseKey(props.initialMonth);
  const [weekdays, setWeekdays] = useState<number[]>(props.initialWeekdays);
  const [count, setCount] = useState(props.initialCount);
  const [picked, setPicked] = useState<string | null>(null);
  const [skipHolidays, setSkipHolidays] = useState(true);
  const [view, setView] = useState({ y: start.getFullYear(), m: start.getMonth() });

  const ready = weekdays.length === 2;
  const { dates, skipped } = ready && picked ? makeDates(picked, weekdays, count, skipHolidays) : { dates: [], skipped: [] };
  const rounds: Record<string, number> = {};
  dates.forEach((d, i) => (rounds[d] = i + 1));

  function toggleDay(w: number) {
    setWeekdays((prev) => (prev.includes(w) ? prev.filter((x) => x !== w) : [...prev, w].slice(-2)));
  }

  return (
    <div
      className="fixed inset-0 z-20 flex items-end justify-center bg-black/40"
      onClick={(e) => e.target === e.currentTarget && props.onClose()}
    >
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5">
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-zinc-200" />
        <div className="flex items-center justify-between">
          <h3 className="text-2xl font-bold tracking-tight">새 레슨 등록</h3>
          <button onClick={props.onClose} className="rounded-full bg-zinc-100 px-4 py-2 text-[15px] font-medium text-zinc-600">
            닫기
          </button>
        </div>

        <Step n={1} done={ready}>레슨 요일 두 개</Step>
        <div className="grid grid-cols-7 gap-2">
          {[...DOW].map((w, i) => (
            <button
              key={w}
              type="button"
              onClick={() => toggleDay(i)}
              className={`aspect-square rounded-full text-lg font-semibold transition ${
                weekdays.includes(i) ? "bg-teal-700 text-white shadow" : "bg-zinc-100 text-zinc-600"
              }`}
            >
              {w}
            </button>
          ))}
        </div>
        <p className="mt-3 text-[15px] text-zinc-500">
          {ready ? (
            <>매주 <b className="font-semibold text-zinc-900">{weekdayText(weekdays)}요일</b>에 레슨해요</>
          ) : (
            `요일을 ${2 - weekdays.length}개 더 골라 주세요`
          )}
        </p>

        <Step n={2} done>레슨 횟수</Step>
        <div className="flex items-center gap-3 rounded-3xl bg-zinc-50 p-2">
          <button
            type="button"
            onClick={() => setCount((c) => Math.max(1, c - 1))}
            className="h-12 w-12 rounded-full bg-white text-2xl font-semibold shadow-sm"
            aria-label="횟수 줄이기"
          >
            −
          </button>
          <span className="flex-1 text-center text-2xl font-bold tabular-nums tracking-tight">{count}회</span>
          <button
            type="button"
            onClick={() => setCount((c) => Math.min(MAX_COUNT, c + 1))}
            className="h-12 w-12 rounded-full bg-white text-2xl font-semibold shadow-sm"
            aria-label="횟수 늘리기"
          >
            +
          </button>
        </div>

        <Step n={3} done={dates.length > 0}>첫 레슨 날짜</Step>
        {ready ? (
          <div className="rounded-3xl border border-zinc-100 p-3">
            <div className="mb-3 px-1">
              <MonthNav compact year={view.y} month={view.m} onChange={(y, m) => setView({ y, m })} />
            </div>
            <LessonCalendar year={view.y} month={view.m} rounds={rounds} today={props.today} onPick={setPicked} />
            <MonthHolidays year={view.y} month={view.m} />
          </div>
        ) : (
          <div className="rounded-3xl bg-zinc-50 py-8 text-center text-[15px] text-zinc-400">요일을 먼저 골라 주세요</div>
        )}

        <label className="mt-4 flex items-center justify-between rounded-2xl bg-zinc-50 px-4 py-3.5">
          <span className="text-[17px] font-medium">공휴일은 빼고 잡기</span>
          <input
            type="checkbox"
            checked={skipHolidays}
            onChange={(e) => setSkipHolidays(e.target.checked)}
            className="h-6 w-6 accent-teal-700"
          />
        </label>

        {dates.length > 0 && (
          <>
            <div className="mt-5 rounded-3xl bg-zinc-50 p-4">
              <p className="mb-3 text-[15px] text-zinc-500">
                <b className="font-semibold text-zinc-900">{label(dates[0])}</b> –{" "}
                <b className="font-semibold text-zinc-900">{label(dates[dates.length - 1])}</b>
              </p>
              <ol className="grid grid-cols-5 gap-2 text-center">
                {dates.map((d, i) => (
                  <li key={d} className="rounded-xl bg-white py-2 shadow-sm">
                    <p className="text-[11px] text-zinc-400">{i + 1}회</p>
                    <p className="text-[15px] font-semibold tabular-nums">{shortLabel(d)}</p>
                  </li>
                ))}
              </ol>
              {skipped.length > 0 && (
                <p className="mt-3 text-[14px] text-rose-600">
                  {skipped.map((d) => `${shortLabel(d)} ${HOLIDAYS[d]}`).join(", ")} 은(는) 공휴일이라 빼고 잡았어요
                </p>
              )}
            </div>
            <button
              type="button"
              disabled={props.saving}
              onClick={() => props.onSave(weekdays, dates)}
              className="mt-5 w-full rounded-full bg-zinc-900 py-4 text-lg font-semibold text-white disabled:opacity-40"
            >
              {props.saving ? "저장 중…" : "이대로 등록"}
            </button>
          </>
        )}
        <div className="h-2" />
      </div>
    </div>
  );
}

function Step(props: { n: number; done: boolean; children: React.ReactNode }) {
  return (
    <div className="mb-3 mt-7 flex items-center gap-3">
      <span
        className={`flex h-7 w-7 items-center justify-center rounded-full text-[13px] font-semibold ${
          props.done ? "bg-teal-700 text-white" : "bg-zinc-900 text-white"
        }`}
      >
        {props.done ? "✓" : props.n}
      </span>
      <span className="text-lg font-semibold tracking-tight">{props.children}</span>
    </div>
  );
}
