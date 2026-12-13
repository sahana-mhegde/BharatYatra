"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const LINKS = [
  { href: "/", label: "Home", icon: "🏠" },
  { href: "/login", label: "Sign In", icon: "🔑" },
  { href: "/signup", label: "Create account", icon: "✨" },
  { href: "/plan", label: "Travel form", icon: "🧳" },
  { href: "/contact", label: "Contact us", icon: "✉️" },
];

/**
 * Menu on the left of every page, collapsed by default.
 * - Computers: a slim strip of icons; ☰ widens it to show the labels.
 * - Phones: a bar at the top; ☰ drops the links down.
 * The toggle is why this component runs in the browser.
 */
export function SideMenu() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <aside
      className={`border-b border-slate-900/10 bg-white/70 backdrop-blur-sm transition-[width] md:sticky md:top-0 md:h-screen md:shrink-0 md:border-r md:border-b-0 ${
        open ? "md:w-56" : "md:w-16"
      }`}
    >
      <div className="flex items-center justify-between gap-2 px-3 py-3 md:flex-col md:items-stretch md:py-4">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-controls="side-menu-links"
          className="order-last rounded-md px-2 py-1 text-xl text-slate-700 hover:bg-slate-900/5 md:order-first md:self-start md:px-3"
        >
          <span aria-hidden="true">☰</span>
          <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
        </button>
        <Link
          href="/"
          className={`font-bold text-orange-700 ${open ? "" : "md:hidden"}`}
        >
          🇮🇳 Trip Planner
        </Link>
      </div>

      <nav
        id="side-menu-links"
        aria-label="Main"
        className={`${open ? "block" : "hidden"} px-2 pb-3 md:block`}
      >
        <ul className="space-y-1">
          {LINKS.map(({ href, label, icon }) => {
            const active = pathname === href;
            return (
              <li key={href}>
                <Link
                  href={href}
                  onClick={() => setOpen(false)}
                  aria-current={active ? "page" : undefined}
                  title={label}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                    active
                      ? "bg-orange-100 text-orange-800"
                      : "text-slate-700 hover:bg-slate-900/5"
                  }`}
                >
                  <span aria-hidden="true" className="text-base">
                    {icon}
                  </span>
                  <span className={open ? "" : "md:sr-only"}>{label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}
