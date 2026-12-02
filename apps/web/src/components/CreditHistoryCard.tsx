import * as Tabs from "@radix-ui/react-tabs";
import * as Tooltip from "@radix-ui/react-tooltip";
import { AlertTriangle, History, Landmark, ServerCrash } from "lucide-react";
import type { InformeCrediticio, BcraEndpointResult } from "@informe/shared";

interface SituacionInfo {
  label: string;
  desc: string;
  badge: string;
  dot: string;
}

const SITUACIONES_INFO: Record<number, SituacionInfo> = {
  1: { label: "1 - Normal", desc: "Atraso menor a 31 días.", badge: "bg-emerald-500/15 text-emerald-400 print:bg-emerald-100 print:text-emerald-800", dot: "bg-emerald-500/20 text-emerald-400" },
  2: { label: "2 - Seguimiento especial", desc: "Atraso entre 31 y 90 días.", badge: "bg-amber-500/15 text-amber-400 print:bg-amber-100 print:text-amber-800", dot: "bg-amber-500/20 text-amber-400" },
  3: { label: "3 - Con problemas", desc: "Atraso entre 90 y 180 días.", badge: "bg-orange-500/15 text-orange-400 print:bg-orange-100 print:text-orange-800", dot: "bg-orange-500/20 text-orange-400" },
  4: { label: "4 - Alto riesgo", desc: "Atraso entre 180 días y 1 año.", badge: "bg-rose-500/15 text-rose-400 print:bg-rose-100 print:text-rose-800", dot: "bg-rose-500/20 text-rose-400" },
  5: { label: "5 - Irrecuperable", desc: "Atraso superior a 1 año.", badge: "bg-red-600/20 text-red-400 print:bg-red-100 print:text-red-800", dot: "bg-red-600/25 text-red-400" }
};

const MESES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

const formatMoney = (n: number): string =>
  new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS" }).format(n);

const formatCompact = (n: number): string =>
  new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(n);

const formatPeriodo = (p?: string): string => (p?.length === 6 ? `${p.slice(4, 6)}/${p.slice(0, 4)}` : p || "-");

interface EntidadData {
  entidad?: string;
  situacion?: number;
  monto?: number;
  diasAtrasoPago?: number;
}

interface PeriodoData {
  periodo?: string;
  entidades?: EntidadData[];
}

interface CeldaMatriz {
  monto: number;
  situacion: number;
}

function esErrorDeServicio(bloque: BcraEndpointResult): boolean {
  if (!bloque || bloque.ok) return false;
  const raw = bloque.raw as Record<string, unknown> | null;
  const status = raw?.status as number | undefined;
  if (status === 404) return false;
  return Boolean(bloque.error && !bloque.error.includes("404"));
}

function SituacionBadge({ situacion }: { situacion: number }) {
  const s = Number(situacion) || 1;
  const info = SITUACIONES_INFO[s] || { label: `Sit. ${s}`, desc: "Clasificación BCRA", badge: "bg-slate-700 text-slate-200" };

  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <span className={`inline-flex cursor-help items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${info.badge}`}>{info.label}</span>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content sideOffset={5} className="z-50 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 shadow-lg">
          {info.desc}
          <Tooltip.Arrow className="fill-slate-700" />
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

interface CreditHistoryCardProps {
  crediticio: InformeCrediticio;
}

export function CreditHistoryCard({ crediticio }: CreditHistoryCardProps) {
  const ultimoPeriodo = (crediticio.actual?.data as { periodos?: PeriodoData[] })?.periodos?.[0];
  const causalesData = crediticio.cheques?.data as { causales?: Array<{ causal: string; entidades?: Array<{ detalle?: Array<{ nroCheque?: string; fechaRechazo?: string; monto?: number; estadoMulta?: string }> }> }> } | null;
  const causales = causalesData?.causales ?? [];
  const periodosHist = ((crediticio.historica?.data as { periodos?: PeriodoData[] })?.periodos) ?? [];

  const bcraCaido =
    esErrorDeServicio(crediticio.actual) ||
    esErrorDeServicio(crediticio.historica) ||
    esErrorDeServicio(crediticio.cheques);

  const mensajeCaida =
    crediticio.actual?.error ||
    crediticio.historica?.error ||
    crediticio.cheques?.error ||
    "Servicio BCRA temporalmente no disponible.";

  const porAnio: Record<string, Record<string, (CeldaMatriz | null)[]>> = {};
  periodosHist.forEach((p) => {
    if (p.periodo?.length !== 6) return;
    const anio = p.periodo.slice(0, 4);
    const mesIdx = parseInt(p.periodo.slice(4, 6), 10) - 1;
    if (!porAnio[anio]) porAnio[anio] = {};
    (p.entidades ?? []).forEach((e) => {
      const nombre = e.entidad ?? "Desconocida";
      if (!porAnio[anio][nombre]) porAnio[anio][nombre] = new Array(12).fill(null);
      porAnio[anio][nombre][mesIdx] = {
        monto: (e.monto ?? 0) * 1000,
        situacion: e.situacion ?? 1
      };
    });
  });

  const aniosOrdenados = Object.keys(porAnio).sort((a, b) => Number(b) - Number(a));

  return (
    <>
      {bcraCaido && (
        <div className="flex items-center gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
          <ServerCrash className="h-4 w-4 shrink-0 text-amber-400" />
          <span>
            <strong>BCRA Central de Deudores:</strong> {mensajeCaida} (Los datos crediticios se mostrarán cuando el Banco Central restablezca su API).
          </span>
        </div>
      )}

      <section className="rounded-xl border border-slate-800 bg-slate-900 p-5 shadow-lg print:break-before-page print:border-slate-300 print:bg-white print:shadow-none">
        <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-400 print:text-sky-700">
          <Landmark className="h-4 w-4" />
          <h3>Situación Crediticia Actual (BCRA)</h3>
        </div>
        <p className="mb-3 rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs text-slate-400 print:border-slate-300 print:bg-slate-50 print:text-slate-600">
          <strong>Actualización BCRA:</strong> La cartera crediticia se actualiza mensualmente con un desfase administrativo habitual de 30 a 60 días respecto al cierre de cada entidad; cancelaciones recientes pueden no reflejarse aún. Los cheques rechazados se actualizan en días hábiles.
        </p>

        {(ultimoPeriodo?.entidades?.length ?? 0) > 0 ? (
          <div className="overflow-x-auto">
            <p className="mb-2 text-xs text-slate-400 print:text-slate-600">
              Período informado: <strong className="text-slate-200 print:text-slate-900">{formatPeriodo(ultimoPeriodo!.periodo)}</strong>
            </p>
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-xs uppercase text-slate-400 print:border-slate-300">
                  <th className="px-2 py-2">Entidad</th>
                  <th className="px-2 py-2">Situación</th>
                  <th className="px-2 py-2">Monto</th>
                  <th className="px-2 py-2">Días Atraso</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 print:divide-slate-200">
                {ultimoPeriodo!.entidades!.map((ent, idx) => (
                  <tr key={idx}>
                    <td className="px-2 py-2.5 font-medium">{ent.entidad}</td>
                    <td className="px-2 py-2.5"><SituacionBadge situacion={ent.situacion ?? 1} /></td>
                    <td className="px-2 py-2.5 font-mono text-xs">{formatMoney((ent.monto ?? 0) * 1000)}</td>
                    <td className="px-2 py-2.5 font-mono text-xs">{ent.diasAtrasoPago ?? 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-slate-400">
            {esErrorDeServicio(crediticio.actual)
              ? `No disponible (${crediticio.actual.error})`
              : "No registra deudas activas en el último período informado."}
          </p>
        )}
      </section>

      <section className="rounded-xl border border-slate-800 bg-slate-900 p-5 shadow-lg print:break-inside-avoid print:border-slate-300 print:bg-white print:shadow-none">
        <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-400 print:text-sky-700">
          <AlertTriangle className="h-4 w-4" />
          <h3>Cheques Rechazados (BCRA)</h3>
        </div>

        {causales.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-xs uppercase text-slate-400 print:border-slate-300">
                  <th className="px-2 py-2">N° Cheque</th>
                  <th className="px-2 py-2">Causal</th>
                  <th className="px-2 py-2">Fecha</th>
                  <th className="px-2 py-2">Monto</th>
                  <th className="px-2 py-2">Multa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 print:divide-slate-200">
                {causales.flatMap((c) =>
                  (c.entidades ?? []).flatMap((ent) =>
                    (ent.detalle ?? []).map((d, idx) => (
                      <tr key={`${d.nroCheque}-${idx}`}>
                        <td className="px-2 py-2 font-mono text-xs">{d.nroCheque}</td>
                        <td className="px-2 py-2">{c.causal}</td>
                        <td className="px-2 py-2">{d.fechaRechazo}</td>
                        <td className="px-2 py-2 font-mono text-xs">{formatMoney(d.monto ?? 0)}</td>
                        <td className="px-2 py-2">{d.estadoMulta || "-"}</td>
                      </tr>
                    ))
                  )
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-slate-400">
            {esErrorDeServicio(crediticio.cheques)
              ? `No disponible (${crediticio.cheques.error})`
              : "No registra cheques rechazados."}
          </p>
        )}
      </section>

      <section className="rounded-xl border border-slate-800 bg-slate-900 p-5 shadow-lg print:border-slate-300 print:bg-white print:shadow-none">
        <Tabs.Root defaultValue="detalle">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-400 print:text-sky-700">
              <History className="h-4 w-4" />
              <h3>Historial Crediticio (Últimos 24 meses)</h3>
            </div>

            {periodosHist.length > 0 && (
              <Tabs.List className="inline-flex rounded-lg border border-slate-800 bg-slate-950 p-1 print:hidden">
                <Tabs.Trigger value="detalle" className="rounded-md px-3 py-1 text-xs font-semibold text-slate-400 transition data-[state=active]:bg-sky-400 data-[state=active]:text-slate-950">Detalle por Período</Tabs.Trigger>
                <Tabs.Trigger value="matriz" className="rounded-md px-3 py-1 text-xs font-semibold text-slate-400 transition data-[state=active]:bg-sky-400 data-[state=active]:text-slate-950">Grilla Banco × Mes</Tabs.Trigger>
              </Tabs.List>
            )}
          </div>

          {periodosHist.length === 0 ? (
            <p className="text-sm text-slate-400">
              {esErrorDeServicio(crediticio.historica) ? `No disponible (${crediticio.historica.error})` : "Sin registros históricos disponibles."}
            </p>
          ) : (
            <>
              <Tabs.Content value="detalle" className="overflow-x-auto outline-none">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-800 text-xs uppercase text-slate-400 print:border-slate-300">
                      <th className="px-2 py-2">Período</th>
                      <th className="px-2 py-2">Desglose por Entidad</th>
                      <th className="px-2 py-2">Peor Situación</th>
                      <th className="px-2 py-2">Deuda Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70 print:divide-slate-200">
                    {periodosHist.map((p) => {
                      const ents = [...(p.entidades ?? [])].sort((a, b) => (b.situacion ?? 1) - (a.situacion ?? 1) || (b.monto ?? 0) - (a.monto ?? 0));
                      const total = ents.reduce((acc, e) => acc + (e.monto ?? 0) * 1000, 0);
                      const peor = ents.reduce((max, e) => Math.max(max, e.situacion ?? 1), 1);
                      return (
                        <tr key={p.periodo}>
                          <td className="whitespace-nowrap px-2 py-2.5 align-top font-bold">{formatPeriodo(p.periodo)}</td>
                          <td className="px-2 py-2.5">
                            <div className="flex flex-col gap-1.5">
                              {ents.map((e, i) => {
                                const sit = e.situacion ?? 1;
                                const borderAlert = sit >= 4 ? "border-l-2 border-l-rose-500 bg-rose-500/5" : sit === 3 ? "border-l-2 border-l-orange-500 bg-orange-500/5" : "bg-slate-950/60 print:bg-slate-50";
                                return (
                                  <div key={i} className={`flex flex-wrap items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-xs ${borderAlert}`}>
                                    <span className="font-semibold text-slate-100 print:text-slate-900">{e.entidad}</span>
                                    <span className="flex items-center gap-2">
                                      <span className="font-mono text-slate-400 print:text-slate-600">{formatMoney((e.monto ?? 0) * 1000)}</span>
                                      <SituacionBadge situacion={sit} />
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-2 py-2.5 align-top"><SituacionBadge situacion={peor} /></td>
                          <td className="whitespace-nowrap px-2 py-2.5 align-top font-mono text-xs font-bold">{formatMoney(total)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </Tabs.Content>

              <Tabs.Content value="matriz" className="space-y-4 outline-none">
                {aniosOrdenados.map((anio) => (
                  <div key={anio}>
                    <div className="mb-1.5 text-xs font-bold uppercase tracking-wider text-sky-400 print:text-sky-700">Año {anio}</div>
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-center text-xs">
                        <thead>
                          <tr className="border border-slate-800 bg-slate-950/70 text-slate-400 print:border-slate-300 print:bg-slate-100">
                            <th className="min-w-[180px] border border-slate-800 px-2 py-1.5 text-left print:border-slate-300">Banco / Financiera</th>
                            {MESES.map((m) => <th key={m} className="border border-slate-800 px-1.5 py-1.5 print:border-slate-300">{m}</th>)}
                          </tr>
                        </thead>
                        <tbody>
                          {Object.keys(porAnio[anio]).sort().map((banco) => (
                            <tr key={banco}>
                              <td className="border border-slate-800 px-2 py-1.5 text-left font-semibold print:border-slate-300">{banco}</td>
                              {porAnio[anio][banco].map((celda, idx) =>
                                celda ? (
                                  <td key={idx} className="border border-slate-800 px-1 py-1.5 print:border-slate-300">
                                    <span className="mb-1 block font-mono text-[10px] text-slate-300 print:text-slate-700">{formatCompact(celda.monto)}</span>
                                    <span className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${SITUACIONES_INFO[celda.situacion]?.dot || "bg-slate-700 text-slate-200"}`}>{celda.situacion}</span>
                                  </td>
                                ) : (
                                  <td key={idx} className="border border-slate-800 bg-slate-950/30 text-slate-600 print:border-slate-300">-</td>
                                )
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
              </Tabs.Content>
            </>
          )}
        </Tabs.Root>
      </section>
    </>
  );
}
