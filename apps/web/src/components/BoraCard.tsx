import { ExternalLink, Newspaper } from "lucide-react";
import type { BoraResponse } from "@informe/shared";

interface BoraCardProps {
  bora: BoraResponse;
}

export function BoraCard({ bora }: BoraCardProps) {
  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900 p-5 shadow-lg print:break-inside-avoid print:border-slate-300 print:bg-white print:shadow-none">
      <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-400 print:text-sky-700">
        <Newspaper className="h-4 w-4" />
        <h3>Menciones en Boletín Oficial (BORA)</h3>
      </div>

      {bora?.resultados?.length > 0 ? (
        <div className="overflow-x-auto">
          <p className="mb-2 text-xs text-slate-400 print:text-slate-600">
            Coincidencias para <strong className="text-slate-200 print:text-slate-900">{bora.terminoBuscado}</strong> ({bora.total})
          </p>
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs uppercase text-slate-400 print:border-slate-300">
                <th className="px-2 py-2">Fecha</th>
                <th className="px-2 py-2">Sección</th>
                <th className="px-2 py-2">Publicación</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 print:divide-slate-200">
              {bora.resultados.map((item, idx) => (
                <tr key={idx}>
                  <td className="whitespace-nowrap px-2 py-2.5 font-mono text-xs">{item.fechaPublicacion}</td>
                  <td className="px-2 py-2.5 text-xs text-slate-300 print:text-slate-700">{item.seccion}</td>
                  <td className="px-2 py-2.5">
                    <a href={item.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-sky-400 hover:underline print:text-sky-700">
                      {item.titulo}
                      <ExternalLink className="h-3.5 w-3.5 shrink-0 print:hidden" />
                    </a>
                    <p className="mt-1 text-xs text-slate-400 print:text-slate-600">{item.extracto}</p>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-slate-400">
          Sin publicaciones registradas en Sociedades o Edictos.{" "}
          <a href="https://www.boletinoficial.gob.ar/busquedaAvanzada/segunda" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-sky-400 hover:underline print:hidden">
            Abrir buscador oficial
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </p>
      )}
    </section>
  );
}
