import * as Separator from "@radix-ui/react-separator";
import { MapPin, UserCheck } from "lucide-react";
import { ScoreGauge } from "./ScoreGauge.js";
import type { Identidad, ScoringResult } from "@informe/shared";

interface FieldRowProps {
  label: string;
  value: string;
  unavailable?: boolean;
}

function FieldRow({ label, value, unavailable }: FieldRowProps) {
  return (
    <div className="flex items-baseline gap-2 border-b border-dashed border-slate-800 py-1.5 text-sm print:border-slate-300">
      <span className="font-bold text-sky-400 print:text-sky-700">•</span>
      <span className="w-36 shrink-0 text-xs font-bold uppercase tracking-wide text-slate-400 print:text-slate-600">{label}:</span>
      <span className={unavailable ? "text-xs italic text-slate-500" : "font-semibold text-slate-100 print:text-slate-900"}>{value}</span>
    </div>
  );
}

interface PersonalDataCardProps {
  identidad: Identidad;
  scoring: ScoringResult;
  fechaConsulta: string;
}

export function PersonalDataCard({ identidad, scoring, fechaConsulta }: PersonalDataCardProps) {
  const {
    esJuridica, nombreCompleto, cuilFormateado, cuil,
    dni, sexo, fechaNacimiento, edad, fechaFallecimiento, estadoClave, domicilios
  } = identidad;

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900 p-5 shadow-lg print:break-inside-avoid print:border-slate-300 print:bg-white print:shadow-none">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-white print:text-slate-900">{nombreCompleto.toUpperCase()}</h2>
          <p className="mt-0.5 font-mono text-xs text-slate-400 print:text-slate-600">
            Consulta generada el {new Date(fechaConsulta).toLocaleString("es-AR")}
          </p>
        </div>
        <ScoreGauge scoring={scoring} />
      </div>

      <Separator.Root className="my-4 h-px bg-slate-800 print:bg-slate-300" />

      <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-400 print:text-sky-700">
        <UserCheck className="h-4 w-4" />
        <h3>Datos Personales (Padrón ARCA A13)</h3>
      </div>

      <div className="grid grid-cols-1 gap-x-8 md:grid-cols-2">
        <div>
          <FieldRow label={esJuridica ? "Razón Social" : "Nombre completo"} value={nombreCompleto} />
          {esJuridica && <FieldRow label="Tipo Persona" value="JURÍDICA" />}
          <FieldRow label="CUIT / CUIL" value={`${cuilFormateado} (${cuil})`} />
          <FieldRow label="Estado Clave" value={estadoClave || "No informado"} unavailable={!estadoClave} />
          <FieldRow label="Nacimiento" value={fechaNacimiento || "No informado"} unavailable={!fechaNacimiento} />
        </div>
        <div>
          <FieldRow label="N° DNI" value={dni || "No aplica"} unavailable={!dni} />
          <FieldRow label="Sexo" value={sexo || "No informado"} />
          <FieldRow label="Edad" value={edad !== null ? `${edad} años` : "No disponible"} unavailable={edad === null} />
          <FieldRow label="Defunción" value={fechaFallecimiento || "Sin registro"} unavailable={!fechaFallecimiento} />
          <FieldRow label="Ejemplar DNI" value="Dato privado RENAPER" unavailable />
        </div>
      </div>

      <div className="mt-5 mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-400 print:text-sky-700">
        <MapPin className="h-4 w-4" />
        <h4>Domicilios Declarados (Fiscal y Legal/Real)</h4>
      </div>

      {domicilios?.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs uppercase text-slate-400 print:border-slate-300 print:text-slate-600">
                <th className="px-2 py-2">Tipo</th>
                <th className="px-2 py-2">Ubicación</th>
                <th className="px-2 py-2">Código Postal</th>
                <th className="px-2 py-2">Localidad</th>
                <th className="px-2 py-2">Provincia</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 print:divide-slate-200">
              {domicilios.map((d, idx) => (
                <tr key={idx}>
                  <td className="px-2 py-2">
                    <span className="inline-flex rounded-full bg-sky-500/15 px-2.5 py-0.5 text-xs font-bold text-sky-400 print:bg-sky-100 print:text-sky-800">{d.tipo}</span>
                  </td>
                  <td className="px-2 py-2 font-medium">{d.direccion}</td>
                  <td className="px-2 py-2 font-mono text-xs">{d.codPostal}</td>
                  <td className="px-2 py-2">{d.localidad}</td>
                  <td className="px-2 py-2">{d.provincia}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-slate-400">No registra domicilios declarados en ARCA.</p>
      )}
    </section>
  );
}
