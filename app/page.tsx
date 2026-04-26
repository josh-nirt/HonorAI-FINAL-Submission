import { HonorAIDemoPage } from "../components/HonorAIDemoPage";
import { HonorAIPitchSection } from "../components/HonorAIPitchSection";

export default function HomePage() {
  return (
    <div className="min-h-screen">
      <HonorAIDemoPage />
      <section className="px-4 pb-2 pt-8 md:px-6 lg:px-8" aria-label="HonorAI story transition">
        <div className="mx-auto max-w-7xl">
          <div className="flex items-center gap-4">
            <div className="h-px flex-1 bg-slate-300" />
            <div className="rounded-full border border-slate-200 bg-white px-4 py-2 text-center shadow-sm">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                Below: Why this matters
              </p>
              <p className="mt-1 text-sm text-slate-700">
                LMS-native. Built for schools. Ethical support, not AI avoidance.
              </p>
            </div>
            <div className="h-px flex-1 bg-slate-300" />
          </div>
        </div>
      </section>
      <HonorAIPitchSection />
    </div>
  );
}
