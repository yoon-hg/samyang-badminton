import { HOLIDAYS } from "@/lib/holidays";

// 레슨: 요일 2개 · 횟수 · 시작일로 묶음 등록. 날짜 문자열은 모두 로컬 기준 "YYYY-MM-DD".

// 레슨 시간 (2026-12-04 확정)
export const LESSON_TIME = "저녁 7시 ~ 9시";
export const DEFAULT_COUNT = 10;
export const MAX_COUNT = 30;
export const DOW = "일월화수목금토";

/** 참여 여부: 새 레슨에 지난 인원을 가져오면 "확인 전", 직접 추가하면 "참여" */
export const ATTENDS = ["확인 전", "참여", "불참"] as const;
export type Attend = (typeof ATTENDS)[number];

export type LessonMember = { id: number; course_id: number; name: string; attend: Attend; created_at: string };
export type LessonCourse = {
  id: number;
  weekdays: number[];
  lesson_count: number;
  lesson_dates: string[];
  lesson_fee: number | null;
  bank_account: string | null;
  created_at: string;
  lesson_members: LessonMember[];
};

const pad = (n: number) => String(n).padStart(2, "0");
export const toKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseKey = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
export const todayKey = () => toKey(new Date());

/** 12월 8일 (화) */
export const label = (s: string) => {
  const d = parseKey(s);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${DOW[d.getDay()]})`;
};
/** 12월 8일 화요일 */
export const longLabel = (s: string) => {
  const d = parseKey(s);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${DOW[d.getDay()]}요일`;
};
/** 12/8 */
export const shortLabel = (s: string) => {
  const d = parseKey(s);
  return `${d.getMonth() + 1}/${d.getDate()}`;
};
export const weekdayText = (w: number[]) => [...w].sort().map((x) => DOW[x]).join("·");
export const daysBetween = (from: string, to: string) =>
  Math.round((parseKey(to).getTime() - parseKey(from).getTime()) / 86_400_000);

/**
 * 시작일부터 고른 요일만 골라 count 개의 날짜. 시작일이 그 요일이 아니면 다음 해당 요일부터.
 * skipHolidays 면 공휴일은 건너뛰고 다음 레슨 요일로 채운다. skipped 에 건너뛴 날짜가 담긴다.
 */
export function makeDates(start: string, weekdays: number[], count: number, skipHolidays = false) {
  const dates: string[] = [];
  const skipped: string[] = [];
  const d = parseKey(start);
  while (dates.length < count) {
    if (weekdays.includes(d.getDay())) {
      const k = toKey(d);
      if (skipHolidays && HOLIDAYS[k]) skipped.push(k);
      else dates.push(k);
    }
    d.setDate(d.getDate() + 1);
  }
  return { dates, skipped };
}

/** from 날짜 레슨을 to 날짜로 옮긴 새 날짜 목록 (날짜 순 정렬 → 회차가 다시 매겨짐) */
export function moveDate(dates: string[], from: string, to: string) {
  return dates.map((d) => (d === from ? to : d)).sort();
}

/** 지금 보여줄 묶음: 아직 안 끝난 것 중 가장 먼저 시작한 것, 없으면 가장 최근 것 */
export function currentCourse(courses: LessonCourse[], today: string) {
  const sorted = [...courses].sort((a, b) => a.lesson_dates[0].localeCompare(b.lesson_dates[0]));
  return sorted.find((c) => c.lesson_dates[c.lesson_dates.length - 1] >= today) ?? sorted[sorted.length - 1];
}

/** 날짜 → 회차 (모든 묶음) */
export function roundMap(courses: LessonCourse[]) {
  const map: Record<string, number> = {};
  for (const c of courses) c.lesson_dates.forEach((d, i) => (map[d] = i + 1));
  return map;
}
