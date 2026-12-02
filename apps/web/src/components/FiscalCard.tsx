import { Building2 } from "lucide-react";
import type { InformeFiscal } from "@informe/shared";

const formatArs = (n: number): string =>
  new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS" }).format(n);

interface FiscalCardProps {
  fiscal: InformeFiscal;
}

export function FiscalCard({ fiscal }: FiscalCardProps) {
  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900 p-5 shadow-lg print:break-inside-avoid print:border-slate-300 print:bg-white print:shadow-none">
      <div className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-400 print:text-sky-700">
        <Building2 className="h-4 w-4" />
        <h3>Constancia de Inscripción y Situación Impositiva (ARCA A5)</h3>
      </div>

      {!fiscal.encontrado ? (
        <p className="text-sm text-slate-400">{fiscal.motivo || "Sin inscripción tributaria activa."}</p>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 print:border-slate-200 print:bg-slate-50">
              <div className="text-xs uppercase text-slate-400 print:text-slate-600">Régimen Tributario</div>
              <div className="mt-1 text-sm font-semibold">
                {fiscal.monotributo
                  ? `Monotributo Categoría ${fiscal.monotributo.categoria} (${fiscal.monotributo.descripcion})`
                  : "Régimen General / Inscripto"}
              </div>
            </div>

            {fiscal.monotributo?.topeAnualEstimado && (
              <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 print:border-slate-200 print:bg-slate-50">
                <div className="text-xs uppercase text-slate-400 print:text-slate-600">Tope Anual Cat. {fiscal.monotributo.categoria}</div>
                <div className="mt-1 font-mono text-sm font-bold text-emerald-400 print:text-emerald-700">{formatArs(fiscal.monotributo.topeAnualEstimado)}</div>
              </div>
            )}

            {fiscal.fechaContratoSocial && (
              <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 print:border-slate-200 print:bg-slate-50">
                <div className="text-xs uppercase text-slate-400 print:text-slate-600">Constitución Societaria</div>
                <div className="mt-1 font-mono text-sm font-semibold">{fiscal.fechaContratoSocial}</div>
              </div>
            )}
          </div>

          {fiscal.impuestos.length > 0 && (
            <div className="mt-5">
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400 print:text-slate-600">Impuestos Activos</h4>
              <div className="flex flex-wrap gap-2">
                {fiscal.impuestos.map((imp) => (
                  <span key={imp.codigo} className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs font-medium text-slate-200 print:border-slate-300 print:bg-slate-100 print:text-slate-800">
                    <code className="font-mono text-sky-400 print:text-sky-700">{imp.codigo}</code>
                    {imp.descripcion}
                  </span>
                ))}
              </div>
            </div>
          )}

          {fiscal.actividades.length > 0 && (
            <div className="mt-5">
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400 print:text-slate-600">Actividades Económicas (CLAE)</h4>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-800 text-xs uppercase text-slate-400 print:border-slate-300">
                      <th className="px-2 py-2">Código</th>
                      <th className="px-2 py-2">Descripción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70 print:divide-slate-200">
                    {fiscal.actividades.map((a) => (
                      <tr key={`${a.codigo}-${a.orden}`}>
                        <td className="px-2 py-2 font-mono text-xs text-sky-400 print:text-sky-700">{a.codigo}</td>
                        <td className="px-2 py-2">{a.descripcion}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
