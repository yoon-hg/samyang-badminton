"use client";

import { useState } from "react";

const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;

/** 클립보드 복사. http(휴대폰에서 내부망 주소로 접속 등)에서는 clipboard API 가 없어 예전 방식으로 대신한다. */
async function copyText(text: string) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // 아래 예전 방식으로
  }
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  const ok = document.execCommand("copy");
  document.body.removeChild(ta);
  return ok;
}

/** 레슨비 · 입금 계좌 (보기 전용). 계좌는 [복사]. 수정은 /admin 에서. */
export default function LessonFeeCard(props: { fee: number | null; account: string | null }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    if (!props.account) return;
    if (await copyText(props.account)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } else {
      alert("복사하지 못했어요. 계좌번호를 길게 눌러 복사해 주세요.");
    }
  }

  return (
    <div className="rounded-3xl bg-zinc-50 p-5">
      <p className="text-[15px] text-zinc-500">레슨비</p>
      <p className="mt-0.5 text-[28px] font-bold tabular-nums tracking-tight">
        {props.fee != null ? won(props.fee) : <span className="text-zinc-300">미정</span>}
      </p>
      <div className="mt-4 flex items-center gap-3 border-t border-zinc-200/70 pt-4">
        <div className="min-w-0 flex-1">
          <p className="text-[15px] text-zinc-500">입금 계좌</p>
          <p className="mt-0.5 break-all text-lg font-medium tabular-nums">
            {props.account ?? <span className="text-zinc-300">미정</span>}
          </p>
        </div>
        {props.account && (
          <button
            onClick={copy}
            className={`shrink-0 rounded-full px-5 py-3 text-[15px] font-semibold text-white transition ${
              copied ? "bg-teal-700" : "bg-zinc-900"
            }`}
          >
            {copied ? "복사됨 ✓" : "복사"}
          </button>
        )}
      </div>
    </div>
  );
}
