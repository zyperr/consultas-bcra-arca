import type { InformeCompleto } from "@informe/shared";

interface PrintChromeProps {
  report: InformeCompleto;
}

export function PrintHeader({ report }: PrintChromeProps) {
  if (!report) return null;

  const fechaObj = new Date(report.fechaConsulta);
  const fechaTexto = fechaObj.toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit", year: "numeric" });
  const horaTexto = fechaObj.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" });
  const codigoReporte = `INF-${report.identidad.cuil.slice(-6)}-${fechaObj.getTime().toString(36).toUpperCase().slice(-5)}`;

  return (
    <div className="mb-5 hidden border-b-2 border-slate-900 pb-3 print:block">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="inline-block rounded bg-slate-900 px-2 py-0.5 text-[9px] font-bold uppercase tracking-widest text-white">
            Reporte Consolidado
          </div>
          <h1 className="mt-1 text-lg font-black tracking-tight text-slate-900">
            INFORME COMERCIAL, FISCAL Y CREDITICIO
          </h1>
          <p className="text-[11px] text-slate-600">
            Fuentes Oficiales: BCRA (Central de Deudores) · ARCA (Padrones A13 y A5) · Boletín Oficial (BORA)
          </p>
        </div>

        <div className="rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-right text-[10px] leading-relaxed text-slate-700">
          <div><span className="font-semibold text-slate-500">N° REPORTE:</span> <span className="font-mono font-bold text-slate-900">{codigoReporte}</span></div>
          <div><span className="font-semibold text-slate-500">EMISIÓN:</span> <span className="font-mono">{fechaTexto} {horaTexto} hs</span></div>
          <div><span className="font-semibold text-slate-500">IDENTIFICADOR:</span> <span className="font-mono font-bold text-slate-900">{report.identidad.cuilFormateado}</span></div>
        </div>
      </div>
    </div>
  );
}

export function PrintFooter({ report }: PrintChromeProps) {
  if (!report) return null;

  return (
    <footer className="mt-6 hidden border-t border-slate-300 pt-2.5 text-[10px] leading-snug text-slate-500 print:block">
      <div className="flex items-center justify-between gap-4">
        <p>
          <strong>Nota metodológica:</strong> Los datos expuestos provienen exclusivamente de registros públicos y Web Services oficiales consultados en tiempo real al momento de la emisión. El score estimado es un indicador interno calculado sobre antecedentes financieros y estado fiscal.
        </p>
        <span className="shrink-0 font-mono text-slate-600">CUIT {report.identidad.cuilFormateado}</span>
        <p>
          <strong>Nota metodológica:</strong> Los datos expuestos provienen exclusivamente de registros públicos y Web Services oficiales consultados en tiempo real al momento de la emisión. La información crediticia del BCRA presenta un rezago mensual habitual de 30 a 60 días respecto al cierre bancario.
        </p>
      </div>
    </footer>
  );
}
