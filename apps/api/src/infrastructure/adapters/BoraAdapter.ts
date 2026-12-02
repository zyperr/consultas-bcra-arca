import { formatearCuil } from "@informe/shared";
import type { BoraResponse, BoraResultado } from "@informe/shared";

const BORA_BASE = "https://www.boletinoficial.gob.ar";
const BORA_INIT_URL = `${BORA_BASE}/busquedaAvanzada/segunda`;
const BORA_SEARCH_URL = `${BORA_BASE}/busquedaAvanzada/realizarBusqueda`;

const SECCIONES_MAP: Record<string, string> = {
  primera: "1ª Sección · Legislación",
  segunda: "2ª Sección · Sociedades",
  tercera: "3ª Sección · Edictos y Contrataciones",
  cuarta: "4ª Sección · Dominios"
};

export class BoraAdapter {
  #limpiarHtml(html: string): string {
    return String(html || "")
      .replace(/<[^>]*>/g, " ")
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/\s+/g, " ")
      .trim();
  }

  #parsear(html: string): BoraResultado[] {
    const resultados: BoraResultado[] = [];
    const vistas = new Set<string>();
    const regex = /<a[^>]+href=["'](\/detalleAviso\/(primera|segunda|tercera|cuarta)\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let m: RegExpExecArray | null;

    while ((m = regex.exec(html)) !== null) {
      const url = `${BORA_BASE}${m[1]}`;
      if (vistas.has(url)) continue;
      vistas.add(url);

      const seccion = SECCIONES_MAP[m[2].toLowerCase()] || m[2];
      const bloque = m[3];
      const fecha = bloque.match(/\b(\d{2}\/\d{2}\/\d{4})\b/)?.[1] || "-";
      const tituloRaw = bloque.match(/<(?:h[1-6]|strong|b)[^>]*>([\s\S]*?)<\/(?:h[1-6]|strong|b)>/i)?.[1];
      const texto = this.#limpiarHtml(bloque);

      resultados.push({
        titulo: tituloRaw ? this.#limpiarHtml(tituloRaw) : texto.slice(0, 110) || "Aviso BORA",
        seccion,
        fechaPublicacion: fecha,
        extracto: texto.length > 260 ? `${texto.slice(0, 260)}...` : texto,
        url
      });
    }

    return resultados;
  }

  async buscar(termino: string): Promise<BoraResponse> {
    const limpio = String(termino || "").trim();
    const query = /^\d{11}$/.test(limpio) ? formatearCuil(limpio) : limpio;
    if (query.length < 3) return { terminoBuscado: query, total: 0, resultados: [] };

    const headers: Record<string, string> = {
      "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",
      "Accept-Language": "es-AR,es;q=0.9"
    };

    let cookie = "";
    try {
      const init = await fetch(BORA_INIT_URL, { headers, signal: AbortSignal.timeout(7000) });
      cookie = (init.headers.getSetCookie?.() || []).map((c: string) => c.split(";")[0]).join("; ");
    } catch {
      // Continuar sin cookie previa
    }

    const params = JSON.stringify({
      busquedaRubro: false,
      hayDetalle: true,
      ejecutarBusqueda: true,
      nroNorma: "",
      anioNorma: "",
      texto: query,
      tipoBusqueda: "1",
      fechaDesde: "",
      fechaHasta: "",
      todasLasPalabras: true,
      comienzaCon: false,
      seccion: ["2", "3"]
    });

    const res = await fetch(BORA_SEARCH_URL, {
      method: "POST",
      headers: {
        ...headers,
        "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
        "X-Requested-With": "XMLHttpRequest",
        Origin: BORA_BASE,
        Referer: BORA_INIT_URL,
        ...(cookie ? { Cookie: cookie } : {})
      },
      body: new URLSearchParams({ params }).toString(),
      signal: AbortSignal.timeout(10_000)
    });

    if (!res.ok) throw new Error(`BORA HTTP ${res.status}`);

    const raw = await res.text();
    let html = raw;
    try {
      const json = JSON.parse(raw) as Record<string, string>;
      html = json.content || json.html || "";
    } catch {
      // Respuesta directa en HTML
    }

    const resultados = this.#parsear(html);
    return { terminoBuscado: query, total: resultados.length, resultados };
  }
}
