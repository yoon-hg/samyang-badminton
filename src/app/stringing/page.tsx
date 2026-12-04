"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import TabNav from "@/components/TabNav";
import KakaoShareButton from "@/components/KakaoShareButton";
import { STATUSES, isSupabaseConfigured, supabase, type Status, type StringingOrder } from "@/lib/supabase";

type Filter = "미입금" | "입금완료" | "전체";
const MAX_QTY = 20;

function fetchOrders() {
  return supabase.from("stringing_orders").select("*").order("created_at", { ascending: false });
}

function friendlyError(message: string) {
  if (message.includes("Could not find the") || message.includes("column") || message.includes("status")) {
    return "줄매기 표가 예전 구조예요. SQL Editor 에서 supabase/schema.sql 의 줄매기 부분을 실행해 주세요.";
  }
  return message;
}

/** 카톡 공유 문구: 찾아갈 라켓(가게 완료 · 회수 전), 미입금 */
function stringingShareText(orders: StringingOrder[]) {
  const who = (list: StringingOrder[]) => list.map((o) => `${o.name}(${o.quantity})`).join(", ");
  const ready = orders.filter((o) => o.status === "가게 완료" || o.status === "회수 전");
  const unpaid = orders.filter((o) => !o.paid);
  const lines = ["[삼양클럽 줄매기]"];
  if (ready.length) lines.push(`🏸 라켓 찾아가세요: ${who(ready)}`);
  if (unpaid.length) lines.push(`💰 미입금: ${who(unpaid)}`);
  if (!ready.length && !unpaid.length) lines.push("찾아갈 라켓 · 미입금 없음");
  return lines.join("\n");
}

const dateLabel = (iso: string) => {
  const d = new Date(iso);
  return `${d.getMonth() + 1}/${d.getDate()}`;
};

export default function StringingPage() {
  const [orders, setOrders] = useState<StringingOrder[]>([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [memo, setMemo] = useState("");
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState<Filter>("전체");
  // 여러 개 선택해서 한 번에 바꾸기
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [bulkSaving, setBulkSaving] = useState(false);

  const applyResult = useCallback((res: Awaited<ReturnType<typeof fetchOrders>>) => {
    if (res.error) setError(friendlyError(res.error.message));
    else {
      setError(null);
      setOrders(res.data as StringingOrder[]);
    }
    setLoading(false);
  }, []);

  const load = useCallback(() => fetchOrders().then(applyResult), [applyResult]);

  useEffect(() => {
    if (isSupabaseConfigured) fetchOrders().then(applyResult);
  }, [applyResult]);

  const counts = useMemo(() => {
    const unpaid = orders.filter((o) => !o.paid);
    return {
      미입금: unpaid.length,
      입금완료: orders.length - unpaid.length,
      전체: orders.length,
      unpaidRackets: unpaid.reduce((n, o) => n + o.quantity, 0),
      byStatus: Object.fromEntries(STATUSES.map((st) => [st, orders.filter((o) => o.status === st).length])) as Record<Status, number>,
    };
  }, [orders]);

  const visible = useMemo(
    () =>
      orders.filter((o) => (filter === "미입금" ? !o.paid : filter === "입금완료" ? o.paid : true)),
    [orders, filter],
  );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    setSaving(true);
    const { error } = await supabase
      .from("stringing_orders")
      .insert({ name: n, quantity, memo: memo.trim() || null });
    setSaving(false);
    if (error) {
      setError(friendlyError(error.message));
      alert(`접수하지 못했어요.\n${friendlyError(error.message)}`);
      return;
    }
    setName("");
    setQuantity(1);
    setMemo("");
    setFilter("전체");
    void load();
  }

  async function togglePaid(order: StringingOrder) {
    const paid = !order.paid;
    setOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, paid } : o)));
    const { error } = await supabase.from("stringing_orders").update({ paid }).eq("id", order.id);
    if (error) setError(friendlyError(error.message));
    void load();
  }

  async function setStatus(order: StringingOrder, status: Status) {
    if (order.status === status) return;
    setOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, status } : o)));
    const { error } = await supabase.from("stringing_orders").update({ status }).eq("id", order.id);
    if (error) {
      setError(friendlyError(error.message));
      alert(`상태를 바꾸지 못했어요.\n${friendlyError(error.message)}`);
    }
    void load();
  }

  function toggleSelect(id: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function exitSelecting() {
    setSelecting(false);
    setSelected(new Set());
  }

  async function bulkUpdate(patch: { status?: Status; paid?: boolean }, what: string) {
    const ids = [...selected];
    if (!ids.length) return;
    setBulkSaving(true);
    const { error } = await supabase.from("stringing_orders").update(patch).in("id", ids);
    setBulkSaving(false);
    if (error) {
      setError(friendlyError(error.message));
      alert(`바꾸지 못했어요.\n${friendlyError(error.message)}`);
      return;
    }
    alert(`${ids.length}건을 '${what}'(으)로 바꿨어요.`);
    exitSelecting();
    void load();
  }

  async function remove(order: StringingOrder) {
    if (!confirm(`${order.name} 님 접수(라켓 ${order.quantity}개)를 삭제할까요?`)) return;
    const { error } = await supabase.from("stringing_orders").delete().eq("id", order.id);
    if (error) setError(friendlyError(error.message));
    void load();
  }

  return (
    <main className="mx-auto w-full max-w-md px-4 min-[380px]:px-6 pb-24 pt-8">
      <TabNav />

      <p className="text-xs font-semibold uppercase tracking-[0.25em] text-zinc-400">Samyang Badminton</p>
      <h1 className="mt-2 text-[34px] font-bold leading-tight tracking-tight">줄매기</h1>
      <p className="mt-1 text-[17px] text-zinc-500">
        미입금 <b className="font-semibold text-zinc-900">{counts.미입금}건</b> · 라켓{" "}
        <b className="font-semibold text-zinc-900">{counts.unpaidRackets}개</b>
      </p>
      <p className="mt-1 text-[15px] text-zinc-400">
        {STATUSES.filter((st) => st !== "회수 완료")
          .map((st) => `${st} ${counts.byStatus[st]}`)
          .join(" · ")}
      </p>

      {!isSupabaseConfigured && (
        <p className="mt-6 rounded-2xl bg-rose-50 p-4 text-[15px] text-rose-700">
          Supabase 설정이 없습니다. <code>.env.local</code> 에 URL 과 키를 넣어 주세요.
        </p>
      )}
      {error && <p className="mt-6 rounded-2xl bg-rose-50 p-4 text-[15px] text-rose-700">오류: {error}</p>}

      {/* 접수 */}
      <form onSubmit={submit} className="mt-8 space-y-3 rounded-3xl bg-zinc-50 p-4">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="이름"
          className="w-full rounded-2xl border border-zinc-200 bg-white px-4 py-3.5 text-lg placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none"
        />
        <div className="flex items-center gap-3 rounded-2xl border border-zinc-200 bg-white p-1.5 pl-4">
          <span className="flex-1 whitespace-nowrap text-lg text-zinc-500">라켓 개수</span>
          <button
            type="button"
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            className="h-10 w-10 shrink-0 rounded-full bg-zinc-100 text-2xl font-semibold min-[380px]:h-11 min-[380px]:w-11"
            aria-label="개수 줄이기"
          >
            −
          </button>
          <span className="w-11 shrink-0 text-center text-xl font-bold tabular-nums">{quantity}개</span>
          <button
            type="button"
            onClick={() => setQuantity((q) => Math.min(MAX_QTY, q + 1))}
            className="h-10 w-10 shrink-0 rounded-full bg-zinc-100 text-2xl font-semibold min-[380px]:h-11 min-[380px]:w-11"
            aria-label="개수 늘리기"
          >
            +
          </button>
        </div>
        <input
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
          placeholder="메모 (선택)"
          className="w-full rounded-2xl border border-zinc-200 bg-white px-4 py-3.5 text-lg placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none"
        />
        <button
          type="submit"
          disabled={saving || !name.trim() || !isSupabaseConfigured}
          className="w-full rounded-full bg-zinc-900 py-4 text-lg font-semibold text-white disabled:opacity-30"
        >
          {saving ? "저장 중…" : "접수"}
        </button>
      </form>

      <div className="my-10 h-px bg-zinc-100" />

      {/* 목록 */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <nav className="flex flex-wrap gap-2">
          {(["전체", "미입금", "입금완료"] as Filter[]).map((f) => (
            <button
              key={f}
              onClick={() => {
                setFilter(f);
                setSelected(new Set()); // 안 보이는 접수가 선택된 채로 남지 않게
              }}
              className={`rounded-full px-4 py-2 text-[15px] font-medium transition ${
                filter === f ? "bg-zinc-900 text-white" : "bg-zinc-100 text-zinc-600"
              }`}
            >
              {f} <span className="tabular-nums opacity-70">{counts[f]}</span>
            </button>
          ))}
        </nav>
        {orders.length > 0 && (
          <button
            onClick={() => (selecting ? exitSelecting() : setSelecting(true))}
            className={`shrink-0 rounded-full px-4 py-2 text-[15px] font-semibold ${
              selecting ? "bg-zinc-100 text-zinc-600" : "border border-teal-700 text-teal-700"
            }`}
          >
            {selecting ? "취소" : "여러 개 선택"}
          </button>
        )}
      </div>

      {selecting && visible.length > 0 && (
        <button
          onClick={() =>
            setSelected(visible.length > 0 && visible.every((o) => selected.has(o.id)) ? new Set() : new Set(visible.map((o) => o.id)))
          }
          className="mb-2 flex w-full items-center gap-3 rounded-2xl bg-zinc-50 px-4 py-3 text-left text-[17px] font-medium"
        >
          <CheckCircle on={visible.length > 0 && visible.every((o) => selected.has(o.id))} />
          {visible.length > 0 && visible.every((o) => selected.has(o.id)) ? "전체 선택 해제" : `보이는 ${visible.length}건 모두 선택`}
        </button>
      )}

      {loading ? (
        <p className="py-10 text-center text-zinc-400">불러오는 중…</p>
      ) : visible.length === 0 ? (
        <p className="py-10 text-center text-[15px] text-zinc-400">
          {filter === "미입금" ? "미입금 접수가 없어요" : "접수 내역이 없어요"}
        </p>
      ) : (
        <ul className={`divide-y divide-zinc-100 ${selecting ? "pb-72" : ""}`}>
          {visible.map((o) =>
            selecting ? (
              <li key={o.id}>
                <button
                  onClick={() => toggleSelect(o.id)}
                  className={`flex w-full items-center gap-4 rounded-2xl px-2 py-4 text-left transition ${
                    selected.has(o.id) ? "bg-teal-50" : ""
                  }`}
                >
                  <CheckCircle on={selected.has(o.id)} />
                  <div className="min-w-0 flex-1">
                    <p className="text-lg font-semibold">
                      {o.name}
                      <span className="ml-2 font-normal text-zinc-500">라켓 {o.quantity}개</span>
                    </p>
                    <p className="text-[14px] text-zinc-500">
                      {o.status} · {o.paid ? "입금완료" : "미입금"}
                    </p>
                  </div>
                </button>
              </li>
            ) : (
              <li key={o.id} className="py-4">
                <div className="flex items-center gap-4">
                  <div className="min-w-0 flex-1">
                    <p className="text-lg font-semibold">
                      {o.name}
                      <span className="ml-2 font-normal text-zinc-500">라켓 {o.quantity}개</span>
                    </p>
                    {o.memo && <p className="truncate text-[15px] text-zinc-500">{o.memo}</p>}
                    <p className="mt-0.5 text-[13px] text-zinc-400">
                      {dateLabel(o.created_at)} 접수 ·{" "}
                      <button
                        onClick={() => remove(o)}
                        className="text-zinc-400 underline-offset-2 hover:text-rose-600 hover:underline"
                      >
                        삭제
                      </button>
                    </p>
                  </div>
                  <button
                    onClick={() => togglePaid(o)}
                    className={`shrink-0 rounded-full px-4 py-2.5 text-[15px] font-semibold transition ${
                      o.paid ? "bg-teal-700 text-white" : "border border-rose-200 bg-rose-50 text-rose-600"
                    }`}
                    aria-label={o.paid ? "입금 완료 (누르면 미입금으로)" : "미입금 (누르면 입금 완료로)"}
                  >
                    {o.paid ? "입금완료 ✓" : "미입금"}
                  </button>
                </div>
                <StatusBar value={o.status} onChange={(st) => setStatus(o, st)} />
              </li>
            ),
          )}
        </ul>
      )}
      {!selecting && orders.length > 0 && (
        <div className="mt-8">
          <KakaoShareButton
            label="카톡으로 줄매기 현황 보내기"
            makeText={() => stringingShareText(orders)}
            path="/stringing"
            buttonTitle="줄매기 보기"
          />
        </div>
      )}
      {!selecting && (
        <p className="mt-6 text-center text-[13px] text-zinc-400">
          여러 개를 한 번에 바꾸려면 [여러 개 선택]을 누르세요.
        </p>
      )}

      {/* 선택한 것 한 번에 바꾸기 */}
      {selecting && (
        <div className="fixed inset-x-0 bottom-0 z-10 border-t border-zinc-100 bg-white/95 px-4 min-[380px]:px-6 pb-6 pt-4 shadow-[0_-8px_30px_rgba(0,0,0,0.06)] backdrop-blur">
          <div className="mx-auto max-w-md">
            <p className="mb-3 text-[17px] font-semibold">
              {selected.size ? `${selected.size}건 선택 · 한 번에 바꾸기` : "바꿀 접수를 눌러 선택하세요"}
            </p>
            <div className="grid grid-cols-3 gap-2">
              {STATUSES.map((st) => (
                <button
                  key={st}
                  disabled={!selected.size || bulkSaving}
                  onClick={() => bulkUpdate({ status: st }, st)}
                  className="rounded-2xl bg-zinc-100 py-3 text-[15px] font-semibold text-zinc-800 active:bg-teal-700 active:text-white disabled:opacity-30"
                >
                  {st}
                </button>
              ))}
              <button
                disabled={!selected.size || bulkSaving}
                onClick={() => bulkUpdate({ paid: true }, "입금완료")}
                className="rounded-2xl bg-teal-700 py-3 text-[15px] font-semibold text-white disabled:opacity-30"
              >
                입금완료
              </button>
            </div>
            <button
              disabled={!selected.size || bulkSaving}
              onClick={() => bulkUpdate({ paid: false }, "미입금")}
              className="mt-2 w-full rounded-2xl py-2 text-[14px] text-rose-600 disabled:opacity-30"
            >
              미입금으로 되돌리기
            </button>
          </div>
        </div>
      )}
    </main>
  );
}

/** 5단계 진행 상태. 지난 단계는 진하게, 현재 단계는 청록. 아무 칸이나 눌러 바로 그 상태로. */
function StatusBar(props: { value: Status; onChange: (s: Status) => void }) {
  const current = STATUSES.indexOf(props.value);
  return (
    <div className="mt-3 grid grid-cols-5 gap-1" role="group" aria-label="진행 상태">
      {STATUSES.map((st, i) => {
        const done = i < current;
        const on = i === current;
        return (
          <button
            key={st}
            type="button"
            onClick={() => props.onChange(st)}
            aria-pressed={on}
            className="flex flex-col items-center gap-1.5 pt-1"
          >
            <span
              className={`h-1.5 w-full rounded-full ${on ? "bg-teal-600" : done ? "bg-zinc-900" : "bg-zinc-200"}`}
            />
            <span
              className={`text-[12px] leading-tight min-[380px]:text-[13px] ${
                on ? "font-semibold text-teal-700" : done ? "text-zinc-600" : "text-zinc-400"
              }`}
            >
              {st}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function CheckCircle(props: { on: boolean }) {
  return (
    <span
      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-[15px] font-bold transition ${
        props.on ? "border-teal-700 bg-teal-700 text-white" : "border-zinc-300 text-transparent"
      }`}
      aria-hidden
    >
      ✓
    </span>
  );
}
