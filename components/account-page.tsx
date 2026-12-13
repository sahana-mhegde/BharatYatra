import type { ReactNode } from "react";

/** Centred card layout shared by the Sign In and Create Account pages. */
export function AccountPage({ icon, title, intro, children }: {
  icon: string; title: string; intro: string; children: ReactNode;
}) {
  return (
    <main className="bg-paper flex flex-1 items-start justify-center px-6 py-12">
      <section className="w-full max-w-lg rounded-2xl border border-slate-900/10 bg-white/90 p-8 shadow-sm">
        <p className="text-center text-4xl" aria-hidden="true">{icon}</p>
        <h1 className="mt-3 text-center text-2xl font-bold text-slate-900">{title}</h1>
        <p className="mt-1 mb-6 text-center text-sm text-slate-600">{intro}</p>
        {children}
      </section>
    </main>
  );
}
