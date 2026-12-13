"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/login", label: "Sign In", icon: "🔑" },
  { href: "/signup", label: "Create Account", icon: "✨" },
  { href: "/plan", label: "Travel Form", icon: "🧳" },
];

/** Sign In · Create Account · Travel Form, under the search bar on every page. */
export function QuickLinks() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Quick links"
      className="flex flex-wrap gap-2 border-b border-slate-900/10 bg-white/60 px-4 py-2 backdrop-blur-sm"
    >
      {LINKS.map(({ href, label, icon }) => {
        const active = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
              active
                ? "bg-orange-600 text-white"
                : "border border-slate-900/15 bg-white text-slate-800 hover:border-orange-400 hover:text-orange-700"
            }`}
          >
            <span aria-hidden="true">{icon} </span>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
