import { Suspense } from "react";
import { PlanForm } from "@/components/plan-form";

export const metadata = { title: "Travel form · India Trip Planner" };

export default function PlanPage() {
  return (
    <main className="bg-paper flex-1 px-6 py-5">
      <div className="mx-auto max-w-7xl">
        <h1 className="bg-gradient-to-r from-orange-500 via-pink-600 to-violet-600 bg-clip-text text-2xl font-black tracking-tight sm:text-3xl text-transparent">
          Plan your trip
        </h1>
        <p className="mt-1 mb-4 text-sm text-slate-700">
          Tell us about your trip and get a day-by-day plan. Costs and travel
          times are estimates.
        </p>
        {/* The form reads ?place= from the address and starts fresh on each visit */}
        <Suspense fallback={<p className="text-slate-600">Loading the form…</p>}>
          <PlanForm />
        </Suspense>
      </div>
    </main>
  );
}
