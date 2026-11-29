import type { RiskLevel } from "@/lib/types";
import { RiskBadge } from "@/components/RiskBadge";
import { cn } from "@/lib/cn";
import { getRiskBarColor, getRiskRange } from "@/lib/risk";

interface RiskScoreCardProps {
  score: number;
  level: RiskLevel;
}

export function RiskScoreCard({ score, level }: RiskScoreCardProps) {
  return (
    <section className="rounded-3xl border border-teal-100 bg-white p-6 shadow-soft" aria-label="Wynik ryzyka">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-bold uppercase text-tealguard">Wynik ryzyka</p>
          {/* <wbr /> lets the score wrap after "/" when enlarged text does not fit. */}
          <p className="mt-2 text-5xl font-black text-ink">{score}/<wbr />100</p>
          <p className="mt-1 text-sm font-semibold text-slate-500">Zakres: {getRiskRange(level)}</p>
        </div>
        <RiskBadge level={level} />
      </div>

      <div className="mt-6 h-4 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
        <div className={cn("h-full rounded-full transition-all", getRiskBarColor(level))} style={{ width: `${score}%` }} />
      </div>
      <div className="mt-3 flex justify-between text-xs font-semibold text-slate-500">
        <span>0</span>
        <span>30</span>
        <span>60</span>
        <span>100</span>
      </div>
    </section>
  );
}
