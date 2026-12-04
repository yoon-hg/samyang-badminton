// 카카오톡 공유: 버튼을 누른 사람이 카톡 대화방(단톡방)을 골라 보내는 방식. 무료, 사업자 불필요.
// Kakao Developers > 앱 > 플랫폼 키 > JavaScript 키 의 "JavaScript SDK 도메인" 에 등록한 주소에서만 동작한다.

const SDK_URL = "https://t1.kakaocdn.net/kakao_js_sdk/2.8.2/kakao.min.js";
const SDK_INTEGRITY = "sha384-zt/G7/KfaRQ9dT/QIkS0ujMtzouJqzuSJcXVQu50x0rl/+mD1dc70AeOejVbMD9E";
const TEXT_MAX = 200; // 텍스트 템플릿 글자 수 한도

type KakaoSdk = {
  isInitialized(): boolean;
  init(key: string): void;
  Share: {
    sendDefault(o: {
      objectType: "text";
      text: string;
      link: { mobileWebUrl: string; webUrl: string };
      buttonTitle?: string;
    }): void;
  };
};

declare global {
  interface Window {
    Kakao?: KakaoSdk;
  }
}

export const kakaoKey = process.env.NEXT_PUBLIC_KAKAO_JS_KEY;

let loading: Promise<KakaoSdk> | null = null;

/** SDK 를 한 번만 불러온다. 버튼이 화면에 나올 때 미리 불러 두면 누르자마자 카톡 창을 띄울 수 있다(팝업 차단 방지). */
export function loadKakao(): Promise<KakaoSdk> {
  if (!kakaoKey) return Promise.reject(new Error("NEXT_PUBLIC_KAKAO_JS_KEY 가 없어요."));
  if (!loading) {
    loading = new Promise<KakaoSdk>((resolve, reject) => {
      const ready = () => {
        const k = window.Kakao;
        if (!k) return reject(new Error("카카오 SDK 를 불러오지 못했어요."));
        if (!k.isInitialized()) k.init(kakaoKey);
        resolve(k);
      };
      if (window.Kakao) return ready();
      const s = document.createElement("script");
      s.src = SDK_URL;
      s.integrity = SDK_INTEGRITY;
      s.crossOrigin = "anonymous";
      s.onload = ready;
      s.onerror = () => reject(new Error("카카오 SDK 를 불러오지 못했어요."));
      document.head.appendChild(s);
    }).catch((e) => {
      loading = null; // 다음에 다시 시도
      throw e;
    });
  }
  return loading;
}

function clip(text: string) {
  return text.length <= TEXT_MAX ? text : text.slice(0, TEXT_MAX - 1) + "…";
}

function errorText(e: unknown) {
  if (e instanceof Error) return e.message;
  if (e && typeof e === "object" && "message" in e) return String((e as { message: unknown }).message);
  return String(e);
}

/**
 * 카톡 공유. 키가 없거나 SDK 가 안 되면 문구를 클립보드에 복사한다.
 * 돌려주는 값: { via: "kakao" } (카톡 창을 띄움) | { via: "copied", reason } (복사함, reason = 카톡이 안 된 이유)
 */
export async function shareToKakao(
  text: string,
  path: string,
  buttonTitle: string,
): Promise<{ via: "kakao" } | { via: "copied"; reason: string }> {
  const url = new URL(path, window.location.origin).toString();
  try {
    // 미리 불러 둔 SDK 는 바로 꺼내 써서, 누른 순간 안에서 카톡 창을 띄운다
    const k = window.Kakao?.isInitialized() ? window.Kakao : await loadKakao();
    k.Share.sendDefault({
      objectType: "text",
      text: clip(text),
      link: { mobileWebUrl: url, webUrl: url },
      buttonTitle,
    });
    return { via: "kakao" };
  } catch (e) {
    console.error("[kakao share]", e);
    await navigator.clipboard.writeText(`${text}\n${url}`);
    return { via: "copied", reason: errorText(e) };
  }
}
