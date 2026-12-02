import * as Tooltip from "@radix-ui/react-tooltip";
import { Info } from "lucide-react";
import type { ScoringResult } from "@informe/shared";

interface ScoreGaugeProps {
  scoring: ScoringResult | null;
}

export function ScoreGauge({ scoring }: ScoreGaugeProps) {
  if (!scoring) return null;
  const { puntaje, nivel, factores } = scoring;
  const pct = Math.max(0, Math.min(1, puntaje / 999));
  const angle = -90 + pct * 180;

  let strokeColor = "#22c55e";
  let textClass = "text-emerald-400 print:text-emerald-700";

  if (puntaje < 350) {
    strokeColor = "#ef4444";
    textClass = "text-rose-400 print:text-rose-700";
  } else if (puntaje < 550) {
    strokeColor = "#f97316";
    textClass = "text-orange-400 print:text-orange-700";
  } else if (puntaje < 750) {
    strokeColor = "#eab308";
    textClass = "text-amber-400 print:text-amber-700";
  }

  return (
    <div className="flex items-center gap-4 rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-2.5 print:border-slate-300 print:bg-slate-50">
      <svg viewBox="0 0 200 115" className="h-20 w-36 shrink-0">
        <path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke="#334155" strokeWidth="16" strokeLinecap="round" />
        <path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke={strokeColor} strokeWidth="16" strokeLinecap="round" strokeDasharray={`${pct * 251.2} 251.2`} />
        <g transform={`translate(100, 100) rotate(${angle})`}>
          <line x1="0" y1="0" x2="0" y2="-62" strokeWidth="3" strokeLinecap="round" className="stroke-slate-100 print:stroke-slate-900" />
          <circle cx="0" cy="0" r="5" className="fill-slate-100 print:fill-slate-900" />
        </g>
        <text x="100" y="84" textAnchor="middle" fill="currentColor" fontSize="22" fontWeight="800">{puntaje}</text>
        <text x="100" y="102" textAnchor="middle" fill={strokeColor} fontSize="11" fontWeight="700">{nivel.toUpperCase()}</text>
      </svg>

      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-1.5">
          <span className={`text-xs font-bold uppercase tracking-wider ${textClass}`}>Score Estimado</span>
          <Tooltip.Root>
            <Tooltip.Trigger asChild>
              <button type="button" aria-label="Metodología de scoring" className="text-slate-400 hover:text-sky-400 print:hidden">
                <Info className="h-3.5 w-3.5" />
              </button>
            </Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Content sideOffset={6} className="z-50 max-w-xs rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-200 shadow-xl">
                Puntaje calculado localmente (1–999) ponderando situación actual BCRA, historial de 24 meses, cheques rechazados y estado de clave fiscal ARCA.
                <Tooltip.Arrow className="fill-slate-700" />
              </Tooltip.Content>
            </Tooltip.Portal>
          </Tooltip.Root>
        </div>

        {factores.length > 0 ? (
          <ul className="list-disc space-y-0.5 pl-4 text-xs text-slate-400 print:text-slate-600">
            {factores.slice(0, 3).map((f, idx) => <li key={idx}>{f}</li>)}
          </ul>
        ) : (
          <span className="text-xs text-slate-400">Sin observaciones negativas</span>
        )}
      </div>
    </div>
  );
}
