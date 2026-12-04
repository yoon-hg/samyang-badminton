import { HOLIDAYS, holidayShort } from "@/lib/holidays";
import { DOW } from "@/lib/lessons";

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * 월간 달력. 레슨 날은 청록 동그라미 + 회차, 지난 레슨은 회색, 공휴일은 빨간 숫자 + 이름.
 * onPick 이 있으면 날짜를 누를 수 있음 (pickable 로 누를 수 있는 날을 제한).
 * moving 은 "옮기는 중"인 원래 날짜 (점선 동그라미로 표시).
 */
export default function LessonCalendar(props: {
  year: number;
  month: number; // 0-based
  rounds: Record<string, number>;
  today: string;
  onPick?: (date: string) => void;
  pickable?: (date: string) => boolean;
  moving?: string;
  dimUnpickable?: boolean;
}) {
  const { year, month, rounds, today, onPick, pickable, moving, dimUnpickable } = props;
  const first = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();

  const cells: React.ReactNode[] = [];
  for (let i = 0; i < first; i++) cells.push(<div key={`b${i}`} />);
  for (let d = 1; d <= days; d++) {
    const key = `${year}-${pad(month + 1)}-${pad(d)}`;
    const round = rounds[key];
    const past = key < today;
    const isToday = key === today;
    const holiday = HOLIDAYS[key];
    const red = holiday || (first + d - 1) % 7 === 0;

    let circle = red ? "text-rose-500" : "text-zinc-800";
    if (round && !past) circle = "bg-teal-700 font-semibold text-white shadow-sm";
    if (round && past) circle = "bg-zinc-100 text-zinc-400";
    if (key === moving) circle = "border-2 border-dashed border-teal-700 text-teal-700 line-through";
    if (isToday && !round && key !== moving) circle += " ring-1 ring-zinc-900";

    let sub: React.ReactNode = <span className="invisible">·</span>;
    if (round) sub = <span className={past ? "text-zinc-400" : "text-teal-700"}>{round}회</span>;
    else if (key === moving) sub = <span className="text-teal-700">옮기는 중</span>;
    else if (holiday) sub = <span className="text-rose-500">{holidayShort(holiday)}</span>;
    else if (isToday) sub = <span className="text-zinc-500">오늘</span>;
    // 레슨 날이 공휴일이면 회차 옆에 빨간 점
    const holidayDot = round && holiday ? <span className="ml-0.5 inline-block h-1.5 w-1.5 rounded-full bg-rose-500 align-middle" /> : null;

    const inner = (
      <>
        <span className={`flex aspect-square w-full max-w-11 items-center justify-center rounded-full text-[15px] tabular-nums transition min-[380px]:text-[17px] ${circle}`}>
          {d}
        </span>
        <span className="mt-0.5 max-w-full truncate px-0.5 text-[11px] font-medium tabular-nums">
          {sub}
          {holidayDot}
        </span>
      </>
    );
    const canPick = onPick && (!pickable || pickable(key));
    cells.push(
      canPick ? (
        <button key={key} type="button" onClick={() => onPick(key)} className="flex min-w-0 flex-col items-center py-1">
          {inner}
        </button>
      ) : (
        <div key={key} className={`flex min-w-0 flex-col items-center py-1 ${dimUnpickable && key !== moving ? "opacity-40" : ""}`}>
          {inner}
        </div>
      ),
    );
  }

  return (
    <div>
      <div className="grid grid-cols-7 pb-2 text-center text-[13px] font-medium tracking-wide text-zinc-400">
        {[...DOW].map((w, i) => (
          <div key={w} className={i === 0 ? "text-rose-400" : ""}>
            {w}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-y-1">{cells}</div>
    </div>
  );
}

/** 이 달의 공휴일 한 줄 안내 */
export function MonthHolidays(props: { year: number; month: number }) {
  const prefix = `${props.year}-${pad(props.month + 1)}-`;
  const list = Object.entries(HOLIDAYS).filter(([k]) => k.startsWith(prefix));
  if (!list.length) return null;
  return (
    <p className="mt-3 text-[13px] leading-relaxed text-zinc-500">
      <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-rose-500 align-middle" /> 공휴일 ·{" "}
      {list.map(([k, n]) => `${Number(k.slice(8))}일 ${n}`).join(", ")}
    </p>
  );
}

export function MonthNav(props: { year: number; month: number; onChange: (y: number, m: number) => void; compact?: boolean }) {
  const { year, month, onChange } = props;
  const move = (delta: number) => {
    const d = new Date(year, month + delta, 1);
    onChange(d.getFullYear(), d.getMonth());
  };
  const btn = "flex h-10 w-10 items-center justify-center rounded-full border border-zinc-200 text-xl text-zinc-600 active:bg-zinc-100";
  return (
    <div className="flex items-center justify-between">
      <h2 className={props.compact ? "text-lg font-semibold tabular-nums" : "text-xl font-bold tracking-tight"}>
        {year}년 {month + 1}월
      </h2>
      <div className="flex gap-1">
        <button type="button" onClick={() => move(-1)} className={btn} aria-label="이전 달">‹</button>
        <button type="button" onClick={() => move(1)} className={btn} aria-label="다음 달">›</button>
      </div>
    </div>
  );
}
