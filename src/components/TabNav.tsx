"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "레슨" },
  { href: "/stringing", label: "줄매기" },
];

export default function TabNav() {
  const pathname = usePathname();
  return (
    <nav className="mb-8 flex gap-1 rounded-full bg-zinc-100 p-1 text-[15px] font-medium">
      {TABS.map((t) => {
        const on = pathname === t.href;
        return (
          <Link
            key={t.href}
            href={t.href}
            className={`flex-1 rounded-full py-2.5 text-center transition ${
              on ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500"
            }`}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
