"use client";

import { useState } from "react";
import LessonCalendar, { MonthHolidays, MonthNav } from "@/components/LessonCalendar";
import { HOLIDAYS } from "@/lib/holidays";
import { label, moveDate, parseKey, type LessonCourse } from "@/lib/lessons";

/** 레슨 날짜 하나를 다른 날로 옮기기. 옮긴 뒤 날짜 순으로 회차가 다시 매겨진다. */
export default function MoveLessonSheet(props: {
  course: LessonCourse;
  from: string;
  today: string;
  saving: boolean;
  onSave: (newDates: string[]) => void;
  onClose: () => void;
}) {
  const { course, from } = props;
  const start = parseKey(from);
  const [view, setView] = useState({ y: start.getFullYear(), m: start.getMonth() });
  const [to, setTo] = useState<string | null>(null);

  const fromRound = course.lesson_dates.indexOf(from) + 1;
  const preview = to ? moveDate(course.lesson_dates, from, to) : course.lesson_dates.filter((d) => d !== from);
  const rounds: Record<string, number> = {};
  preview.forEach((d, i) => (rounds[d] = i + 1));
  const taken = new Set(course.lesson_dates);

  return (
    <div
      className="fixed inset-0 z-20 flex items-end justify-center bg-black/40"
      onClick={(e) => e.target === e.currentTarget && props.onClose()}
    >
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5">
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-zinc-200" />
        <div className="flex items-center justify-between">
          <h3 className="text-2xl font-bold tracking-tight">레슨 날짜 옮기기</h3>
          <button onClick={props.onClose} className="rounded-full bg-zinc-100 px-4 py-2 text-[15px] font-medium text-zinc-600">
            닫기
          </button>
        </div>

        <div className="mt-6 flex items-center gap-3 rounded-3xl bg-zinc-50 p-4 text-[17px]">
          <div className="flex-1">
            <p className="text-[13px] text-zinc-400">{fromRound}회 원래 날짜</p>
            <p className="font-semibold text-zinc-400 line-through">{label(from)}</p>
          </div>
          <span className="text-2xl text-zinc-300">→</span>
          <div className="flex-1 text-right">
            <p className="text-[13px] text-zinc-400">옮길 날짜</p>
            <p className={`font-semibold ${to ? "text-teal-700" : "text-zinc-300"}`}>{to ? label(to) : "아래에서 선택"}</p>
          </div>
        </div>
        {to && HOLIDAYS[to] && <p className="mt-2 text-[14px] text-rose-600">고른 날은 공휴일({HOLIDAYS[to]})이에요.</p>}

        <div className="mt-5 rounded-3xl border border-zinc-100 p-3">
          <div className="mb-3 px-1">
            <MonthNav compact year={view.y} month={view.m} onChange={(y, m) => setView({ y, m })} />
          </div>
          <LessonCalendar
            year={view.y}
            month={view.m}
            rounds={rounds}
            today={props.today}
            moving={from}
            dimUnpickable
            onPick={setTo}
            pickable={(d) => !taken.has(d) || d === to}
          />
          <MonthHolidays year={view.y} month={view.m} />
        </div>
        <p className="mt-3 text-[14px] text-zinc-500">이미 레슨이 있는 날은 고를 수 없어요. 옮기면 날짜 순서대로 회차가 다시 매겨져요.</p>

        <button
          type="button"
          disabled={!to || props.saving}
          onClick={() => to && props.onSave(moveDate(course.lesson_dates, from, to))}
          className="mt-5 w-full rounded-full bg-zinc-900 py-4 text-lg font-semibold text-white disabled:opacity-30"
        >
          {props.saving ? "저장 중…" : to ? "이 날로 옮기기" : "옮길 날짜를 골라 주세요"}
        </button>
        <div className="h-2" />
      </div>
    </div>
  );
}
