"use server";

import { cookies } from "next/headers";
import { ADMIN_COOKIE, adminDb, adminToken, checkPassword, isAdmin } from "@/lib/admin";

type Result = { ok: true } | { ok: false; error: string };

export async function checkAdmin() {
  return isAdmin();
}

export async function login(password: string): Promise<Result> {
  if (!process.env.ADMIN_PASSWORD) {
    return { ok: false, error: "서버에 ADMIN_PASSWORD 가 설정되지 않았어요." };
  }
  // 비밀번호 맞추기 시도를 조금 느리게
  await new Promise((r) => setTimeout(r, 500));
  if (typeof password !== "string" || !checkPassword(password)) {
    return { ok: false, error: "비밀번호가 맞지 않아요." };
  }
  (await cookies()).set(ADMIN_COOKIE, adminToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30, // 30일
  });
  return { ok: true };
}

export async function logout() {
  (await cookies()).delete(ADMIN_COOKIE);
}

function dbError(message: string): Result {
  if (message.includes("Invalid API key")) {
    return { ok: false, error: "서버의 SUPABASE_SECRET_KEY 가 올바르지 않아요. .env.local 에 sb_secret_ 로 시작하는 키를 넣고 서버를 다시 켜 주세요." };
  }
  return { ok: false, error: message };
}

/** 레슨 묶음 통째로 삭제 (그 묶음의 인원 · 참여 여부도 같이 지워짐). 어드민만. */
export async function deleteCourse(courseId: number): Promise<Result> {
  if (!(await isAdmin())) return { ok: false, error: "로그인이 필요해요." };
  if (!Number.isInteger(courseId) || courseId <= 0) return { ok: false, error: "잘못된 레슨이에요." };

  const { error } = await adminDb().from("lesson_courses").delete().eq("id", courseId);
  return error ? dbError(error.message) : { ok: true };
}

/** 레슨 묶음에서 하루만 빼기 (횟수 1 줄어듦, 회차는 날짜 순으로 다시 매겨짐). 어드민만. */
export async function deleteLessonDate(courseId: number, date: string): Promise<Result> {
  if (!(await isAdmin())) return { ok: false, error: "로그인이 필요해요." };
  if (!Number.isInteger(courseId) || courseId <= 0) return { ok: false, error: "잘못된 레슨이에요." };
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, error: "잘못된 날짜예요." };

  const db = adminDb();
  const { data, error } = await db.from("lesson_courses").select("lesson_dates").eq("id", courseId).single();
  if (error) return dbError(error.message);

  const dates = (data.lesson_dates as string[]).filter((d) => d !== date);
  if (dates.length === (data.lesson_dates as string[]).length) return { ok: false, error: "이 레슨에 없는 날짜예요. 새로고침해 주세요." };
  if (dates.length === 0) return { ok: false, error: "마지막 하루는 뺄 수 없어요. 묶음 삭제를 눌러 주세요." };

  const { error: upErr } = await db
    .from("lesson_courses")
    .update({ lesson_dates: dates, lesson_count: dates.length })
    .eq("id", courseId);
  return upErr ? dbError(upErr.message) : { ok: true };
}

/** 레슨 묶음의 레슨비 · 계좌 수정 (어드민만) */
export async function updateCourseFee(courseId: number, fee: number | null, account: string | null): Promise<Result> {
  if (!(await isAdmin())) return { ok: false, error: "로그인이 필요해요." };

  if (!Number.isInteger(courseId) || courseId <= 0) return { ok: false, error: "잘못된 레슨이에요." };
  if (fee !== null && (!Number.isInteger(fee) || fee < 0 || fee > 10_000_000)) {
    return { ok: false, error: "레슨비는 0 ~ 10,000,000원 사이 숫자로 적어 주세요." };
  }
  const acc = typeof account === "string" ? account.trim().slice(0, 100) : null;

  const { error } = await adminDb()
    .from("lesson_courses")
    .update({ lesson_fee: fee, bank_account: acc || null })
    .eq("id", courseId);
  return error ? dbError(error.message) : { ok: true };
}
