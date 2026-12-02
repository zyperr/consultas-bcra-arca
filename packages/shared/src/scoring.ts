import type { ScoringInput, ScoringResult } from "./types.js";

interface EntidadBcra {
  entidad?: string;
  situacion?: number;
  monto?: number;
  diasAtrasoPago?: number;
}

interface PeriodoBcra {
  periodo?: string;
  entidades?: EntidadBcra[];
}

export function calcularScoring({ bcraData, estadoClave }: ScoringInput): ScoringResult {
  let score = 850;
  const factores: string[] = [];

  const periodos = (bcraData?.actual?.data as { periodos?: PeriodoBcra[] })?.periodos ?? [];
  const ultEntidades: EntidadBcra[] = periodos[0]?.entidades ?? [];

  for (const e of ultEntidades) {
    const sit = e.situacion ?? 1;
    if (sit >= 4) {
      score -= 260;
      factores.push(`Situación ${sit} activa en ${e.entidad}`);
    } else if (sit === 3) {
      score -= 170;
      factores.push(`Situación 3 activa en ${e.entidad}`);
    } else if (sit === 2) {
      score -= 80;
      factores.push(`Atraso leve (Sit. 2) en ${e.entidad}`);
    }
    if ((e.diasAtrasoPago ?? 0) > 30) {
      score -= Math.min(120, Math.floor((e.diasAtrasoPago ?? 0) / 2));
    }
  }

  const periodosHist = (bcraData?.historica?.data as { periodos?: PeriodoBcra[] })?.periodos ?? [];
  let peorHist = 1;
  for (const p of periodosHist) {
    for (const e of p.entidades ?? []) {
      if ((e.situacion ?? 1) > peorHist) peorHist = e.situacion ?? 1;
    }
  }
  if (peorHist >= 3 && ultEntidades.every((e) => (e.situacion ?? 1) < peorHist)) {
    score -= peorHist * 25;
    factores.push(`Antecedente histórico en Situación ${peorHist}`);
  }

  const causales = (bcraData?.cheques?.data as { causales?: unknown[] })?.causales ?? [];
  if (causales.length > 0) {
    score -= 180;
    factores.push("Registra cheques rechazados en BCRA");
  }

  if (estadoClave === "ACTIVO") {
    score += 45;
    factores.push("Clave fiscal ACTIVA en ARCA");
  }

  const finalScore = Math.max(1, Math.min(999, Math.round(score)));
  let nivel = "Excelente";
  if (finalScore < 350) nivel = "Riesgo Alto";
  else if (finalScore < 550) nivel = "Riesgo Moderado";
  else if (finalScore < 750) nivel = "Bueno";

  return { puntaje: finalScore, nivel, factores };
}
