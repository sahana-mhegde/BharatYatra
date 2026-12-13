import type { ReactNode } from "react";

/** A centred, friendly card for simple pages (coming soon, contact, search). */
export function MessageCard({
  icon,
  title,
  children,
}: {
  icon: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <main className="bg-paper flex flex-1 items-start justify-center px-6 py-16">
      <section className="w-full max-w-md rounded-2xl border border-slate-900/10 bg-white/85 p-8 text-center shadow-sm">
        <p className="text-4xl" aria-hidden="true">
          {icon}
        </p>
        <h1 className="mt-4 text-2xl font-bold text-slate-900">{title}</h1>
        {children && <div className="mt-3 text-slate-700">{children}</div>}
      </section>
    </main>
  );
}
