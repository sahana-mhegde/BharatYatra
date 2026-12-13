import { Suspense } from "react";
import { PlanForm } from "@/components/plan-form";

export const metadata = { title: "Travel form · India Trip Planner" };

export default function PlanPage() {
  return (
    <main className="bg-paper flex-1 px-6 py-10">
      <div className="mx-auto max-w-4xl">
        <h1 className="bg-gradient-to-r from-orange-500 via-pink-600 to-violet-600 bg-clip-text text-4xl font-black tracking-tight text-transparent">
          Plan your trip
        </h1>
        <p className="mt-2 mb-6 text-slate-700">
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
