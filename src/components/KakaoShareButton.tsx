"use client";

import { useState } from "react";
import { shareToKakao } from "@/lib/kakao";

/** 노란 [카톡으로 공유] 버튼. text 는 누를 때 만든다 (항상 최신 내용). */
export default function KakaoShareButton(props: {
  label?: string;
  makeText: () => string;
  path: string;
  buttonTitle: string;
}) {
  const [busy, setBusy] = useState(false);

  async function onClick() {
    setBusy(true);
    try {
      const r = await shareToKakao(props.makeText(), props.path, props.buttonTitle);
      if (r === "copied") alert("카톡 공유를 쓸 수 없어서 문구를 복사했어요. 단톡방에 붙여 넣어 주세요.");
    } catch {
      alert("공유하지 못했어요. 잠시 뒤 다시 눌러 주세요.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      className="flex w-full items-center justify-center gap-2 rounded-full bg-[#FEE500] py-3 text-[16px] font-semibold text-[#191919] disabled:opacity-50"
    >
      <span aria-hidden>💬</span>
      {props.label ?? "카톡으로 공유"}
    </button>
  );
}
