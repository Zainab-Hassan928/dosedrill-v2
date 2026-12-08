"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  History,
  Info,
  LayoutDashboard,
  LogOut,
  Syringe,
  TrendingUp,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import Logo from "@/components/Logo";

const links = [
  { href: "/dashboard", label: "Dashboard", Icon: LayoutDashboard },
  { href: "/practice", label: "Practice", Icon: Syringe },
  { href: "/history", label: "History", Icon: History },
  { href: "/progress", label: "Progress", Icon: TrendingUp },
  { href: "/reference", label: "Quick reference", Icon: BookOpen },
  { href: "/about", label: "About", Icon: Info },
];

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();

  async function logout() {
    await createClient().auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <aside className="sticky top-0 flex h-screen w-60 shrink-0 flex-col border-r border-white/10 bg-black/20 p-4">
      <div className="mb-8 flex items-center gap-3 px-2 pt-2">
        <Logo size={34} />
        <span className="font-display text-xl font-bold">DoseDrill</span>
      </div>

      <nav className="flex flex-col gap-1">
        {links.map(({ href, label, Icon }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 transition ${
                active
                  ? "bg-accent/20 font-medium text-mint"
                  : "text-muted hover:bg-white/5 hover:text-ink"
              }`}
            >
              <Icon
                size={19}
                strokeWidth={1.75}
                className={`shrink-0 transition ${active ? "text-mint" : "group-hover:text-mint"}`}
              />
              {label}
            </Link>
          );
        })}
      </nav>

      <button
        onClick={logout}
        className="group mt-auto flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-muted transition hover:bg-white/5 hover:text-ink"
      >
        <LogOut size={19} strokeWidth={1.75} className="shrink-0 transition group-hover:text-gold" />
        Log out
      </button>
    </aside>
  );
}