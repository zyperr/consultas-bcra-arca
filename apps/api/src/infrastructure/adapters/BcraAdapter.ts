import https from "node:https";
import type { BcraEndpointResult, BcraResponse } from "@informe/shared";

const BCRA_HOST = "api.bcra.gob.ar";
const BCRA_PREFIX = "/CentralDeDeudores/v1.0";

// Errores de verificación del certificado TLS: se sugiere la opción BCRA_INSECURE_TLS.
const ERRORES_CERT = new Set([
  "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
  "UNABLE_TO_GET_ISSUER_CERT_LOCALLY",
  "SELF_SIGNED_CERT_IN_CHAIN",
  "DEPTH_ZERO_SELF_SIGNED_CERT",
  "CERT_HAS_EXPIRED",
  "ERR_TLS_CERT_ALTNAME_INVALID"
]);

export class BcraAdapter {
  readonly #agent: https.Agent;

  constructor() {
    const inseguro = process.env.BCRA_INSECURE_TLS === "true";
    if (inseguro) {
      console.warn("[BCRA] BCRA_INSECURE_TLS=true: no se verifica el certificado TLS de api.bcra.gob.ar.");
    }
    this.#agent = new https.Agent({ rejectUnauthorized: !inseguro });
  }

  #get(endpoint: string): Promise<BcraEndpointResult> {
    return new Promise((resolve) => {
      const req = https.request(
        {
          hostname: BCRA_HOST,
          path: `${BCRA_PREFIX}${endpoint}`,
          method: "GET",
          agent: this.#agent,
          timeout: 10_000,
          headers: {
            "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",
            Accept: "application/json"
          }
        },
        (res) => {
          let body = "";
          res.setEncoding("utf8");
          res.on("data", (chunk: string) => { body += chunk; });
          res.on("end", () => {
            let json: Record<string, unknown> | null = null;
            try { json = JSON.parse(body); } catch { json = null; }

            if (!res.statusCode || res.statusCode < 200 || res.statusCode >= 300) {
              const msg = (json?.errorMessages as string[])?.join(" ") || `HTTP ${res.statusCode}`;
              resolve({ ok: false, error: msg, data: null, raw: json });
              return;
            }
            resolve({ ok: true, error: null, data: (json?.results as Record<string, unknown>) ?? null, raw: json });
          });
        }
      );

      req.on("timeout", () => {
        req.destroy();
        resolve({ ok: false, error: "Timeout consultando BCRA", data: null, raw: null });
      });

      req.on("error", (err: NodeJS.ErrnoException) => {
        const pista = err.code && ERRORES_CERT.has(err.code)
          ? " (falló la verificación del certificado TLS de BCRA; si confiás en la conexión, definí BCRA_INSECURE_TLS=true en .env)"
          : "";
        resolve({ ok: false, error: `${err.message}${pista}`, data: null, raw: null });
      });

      req.end();
    });
  }

  async consultarTodo(cuil: string): Promise<BcraResponse> {
    const [actual, historica, cheques] = await Promise.all([
      this.#get(`/Deudas/${cuil}`),
      this.#get(`/Deudas/Historicas/${cuil}`),
      this.#get(`/Deudas/ChequesRechazados/${cuil}`)
    ]);

    const denominacion =
      (actual.data as Record<string, unknown>)?.denominacion as string ??
      (historica.data as Record<string, unknown>)?.denominacion as string ??
      (cheques.data as Record<string, unknown>)?.denominacion as string ??
      null;

    return { denominacion, actual, historica, cheques };
  }
}
