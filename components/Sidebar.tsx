"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const links = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/practice", label: "Practice" },
  { href: "/history", label: "History" },
  { href: "/progress", label: "Progress" },
  { href: "/reference", label: "Quick reference" },
  { href: "/about", label: "About" },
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
        <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-mint to-accent" />
        <span className="font-display text-xl font-bold">DoseDrill</span>
      </div>

      <nav className="flex flex-col gap-1">
        {links.map((l) => {
          const active = pathname === l.href;
          return (
            <Link
              key={l.href}
              href={l.href}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 transition ${
                active
                  ? "bg-accent/20 font-medium text-mint"
                  : "text-muted hover:bg-white/5 hover:text-ink"
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${active ? "bg-mint" : "bg-muted/50"}`} />
              {l.label}
            </Link>
          );
        })}
      </nav>

      <button
        onClick={logout}
        className="mt-auto rounded-xl px-3 py-2.5 text-left text-muted transition hover:bg-white/5 hover:text-ink"
      >
        Log out
      </button>
    </aside>
  );
}