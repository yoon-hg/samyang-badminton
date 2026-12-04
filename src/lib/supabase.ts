import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url && anonKey);

export const supabase = createClient(
  url ?? "https://placeholder.supabase.co",
  anonKey ?? "placeholder",
);

/** 줄매기 진행 상태 (순서대로) */
export const STATUSES = ["맡기기 전", "가게 맡김", "가게 완료", "회수 전", "회수 완료"] as const;
export type Status = (typeof STATUSES)[number];

export type StringingOrder = {
  id: number;
  name: string;
  quantity: number;
  memo: string | null;
  paid: boolean;
  status: Status;
  created_at: string;
};
