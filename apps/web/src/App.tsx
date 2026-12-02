import { useState, type FormEvent } from "react";
import * as Accordion from "@radix-ui/react-accordion";
import { ChevronDown, Code2, FileDown, Search } from "lucide-react";
import { calcularScoring } from "@informe/shared";
import type { InformeCompleto, BcraEndpointResult } from "@informe/shared";
import { PersonalDataCard } from "./components/PersonalDataCard.js";
import { FiscalCard } from "./components/FiscalCard.js";
import { CreditHistoryCard } from "./components/CreditHistoryCard.js";
import { BoraCard } from "./components/BoraCard.js";
import { PrintFooter, PrintHeader } from "./components/PrintChrome.js";

const BCRA_PUBLIC_URL = "https://api.bcra.gob.ar/CentralDeDeudores/v1.0";

async function fetchBcraDirecto(endpoint: string): Promise<BcraEndpointResult> {
  try {
    const res = await fetch(`${BCRA_PUBLIC_URL}${endpoint}`);
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      const msg = json?.errorMessages?.join(" ") || `HTTP ${res.status}`;
      return { ok: false, error: msg, data: null, raw: json };
    }
    return { ok: true, error: null, data: json?.results ?? null, raw: json };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err), data: null, raw: null };
  }
}

export default function App() {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState<InformeCompleto | null>(null);

  function handleExportPdf(): void {
    if (!report) return;
    const tituloOriginal = document.title;
    const nombreLimpio = report.identidad.nombreCompleto
      .replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑ\s-]/g, "")
      .trim()
      .replace(/\s+/g, "_");

    document.title = `Informe_${report.identidad.cuilFormateado}_${nombreLimpio || "Consulta"}`;
    window.print();
    setTimeout(() => { document.title = tituloOriginal; }, 500);
  }

  async function handleSubmit(e: FormEvent): Promise<void> {
    e.preventDefault();
    const limpio = query.replace(/\D/g, "");
    if (![7, 8, 11].includes(limpio.length)) {
      setError("Ingresá un DNI (7 u 8 dígitos) o un CUIT / CUIL (11 dígitos).");
      return;
    }

    setLoading(true);
    setError("");
    setReport(null);

    try {
      const res = await fetch(`/api/report/${limpio}`);
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || `Error HTTP ${res.status}`);
      }

      const data = json.data as InformeCompleto;
      const cuil = data.identidad.cuil;

      if (!data.crediticio.actual.ok && !data.crediticio.historica.ok && !data.crediticio.cheques.ok) {
        const [actual, historica, cheques] = await Promise.all([
          fetchBcraDirecto(`/Deudas/${cuil}`),
          fetchBcraDirecto(`/Deudas/Historicas/${cuil}`),
          fetchBcraDirecto(`/Deudas/ChequesRechazados/${cuil}`)
        ]);

        if (actual.ok || historica.ok || cheques.ok) {
          data.crediticio.actual = actual;
          data.crediticio.historica = historica;
          data.crediticio.cheques = cheques;
          data.raw.bcra = { denominacion: null, actual, historica, cheques };

          data.crediticio.scoring = calcularScoring({
            bcraData: { actual, historica, cheques },
            estadoClave: data.identidad.estadoClave
          });

          const nombreBcra =
            (actual.data as Record<string, unknown>)?.denominacion as string ??
            (historica.data as Record<string, unknown>)?.denominacion as string ??
            (cheques.data as Record<string, unknown>)?.denominacion as string;
          if (nombreBcra && data.identidad.nombreCompleto === "Sin denominación") {
            data.identidad.nombreCompleto = nombreBcra;
          }
        }
      }

      setReport(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 print:max-w-none print:px-0 print:py-0">
      <header className="mb-6 print:hidden">
        <h1 className="text-2xl font-bold tracking-tight text-white">
          Informe Unificado · BCRA + ARCA (A13 &amp; A5) + BORA
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Consulta de identidad fiscal, situación crediticia y menciones en el Boletín Oficial
        </p>
      </header>

      <form
        onSubmit={handleSubmit}
        className="mb-6 flex flex-wrap gap-3 rounded-xl border border-slate-800 bg-slate-900 p-4 shadow-lg print:hidden"
      >
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ingresá DNI (8 dígitos) o CUIT / CUIL (11 dígitos)"
            maxLength={13}
            required
            className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2.5 pr-4 pl-10 text-sm text-slate-100 placeholder-slate-500 outline-none transition focus:border-sky-400"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg bg-sky-400 px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-sky-300 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "Consultando..." : "Consultar"}
        </button>

        {report && (
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:border-slate-500 hover:bg-slate-800"
          >
            <FileDown className="h-4 w-4" />
            Exportar PDF
          </button>
        )}
      </form>

      {error && (
        <div className="mb-6 rounded-xl border border-rose-500/50 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      {report && (
        <main className="space-y-5 print:space-y-4">
          <PrintHeader report={report} />
          <PersonalDataCard
            identidad={report.identidad}
            scoring={report.crediticio.scoring}
            fechaConsulta={report.fechaConsulta}
          />
          <FiscalCard fiscal={report.fiscal} />
          <CreditHistoryCard crediticio={report.crediticio} />
          <BoraCard bora={report.boletinOficial} />
          <PrintFooter report={report} />

          <Accordion.Root
            type="single"
            collapsible
            className="rounded-xl border border-slate-800 bg-slate-900 print:hidden"
          >
            <Accordion.Item value="raw-json">
              <Accordion.Header>
                <Accordion.Trigger className="group flex w-full items-center justify-between px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-400 hover:text-slate-200">
                  <span className="inline-flex items-center gap-2">
                    <Code2 className="h-4 w-4 text-sky-400" />
                    Ver respuestas JSON crudas (A13 + A5 + BCRA + BORA)
                  </span>
                  <ChevronDown className="h-4 w-4 transition-transform duration-200 group-data-[state=open]:rotate-180" />
                </Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Content className="border-t border-slate-800 px-5 py-4">
                <pre className="max-h-80 overflow-auto rounded-lg bg-slate-950 p-4 font-mono text-xs text-slate-300">
                  {JSON.stringify(report.raw, null, 2)}
                </pre>
              </Accordion.Content>
            </Accordion.Item>
          </Accordion.Root>
        </main>
      )}
    </div>
  );
}
