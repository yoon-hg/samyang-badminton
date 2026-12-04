// 서버 전용: 어드민 로그인 쿠키 확인 + 관리자 키(Supabase secret key) 클라이언트.
// 클라이언트 컴포넌트에서 import 하지 말 것 (src/app/admin/actions.ts 에서만 사용).
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { createClient } from "@supabase/supabase-js";

export const ADMIN_COOKIE = "samyang_admin";

function adminPassword() {
  const pw = process.env.ADMIN_PASSWORD;
  if (!pw) throw new Error("ADMIN_PASSWORD 환경변수가 없습니다 (.env.local / Vercel 환경변수).");
  return pw;
}

/** 쿠키에 넣는 값: 비밀번호로 서명한 값. 비밀번호를 바꾸면 기존 로그인은 모두 풀린다. */
export function adminToken() {
  return createHmac("sha256", adminPassword()).update("samyang-admin-v1").digest("hex");
}

function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

export function checkPassword(input: string) {
  return safeEqual(input, adminPassword());
}

export async function isAdmin() {
  if (!process.env.ADMIN_PASSWORD) return false;
  const value = (await cookies()).get(ADMIN_COOKIE)?.value;
  return !!value && safeEqual(value, adminToken());
}

/** RLS · 컬럼 권한을 건너뛰는 관리자 키. 반드시 isAdmin() 확인 뒤에만 쓴다. */
export function adminDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("SUPABASE_SECRET_KEY 환경변수가 없습니다 (.env.local / Vercel 환경변수).");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
