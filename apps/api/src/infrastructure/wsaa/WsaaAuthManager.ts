import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import soap from "soap";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "../../../../../");

const WSAA_WSDL = "https://wsaa.afip.gov.ar/ws/services/LoginCms?WSDL";
const SOAP_OPTIONS = { wsdl_headers: { "User-Agent": "Mozilla/5.0" } };

interface WsaaCredentials {
  token: string;
  sign: string;
  expirationTime: string;
}

type CredentialsCache = Record<string, WsaaCredentials>;

class WsaaAuthManager {
  private certPath: string;
  private keyPath: string;
  private cachePath: string;
  private inFlight: Map<string, Promise<WsaaCredentials>>;

  constructor() {
    const envPath = path.join(ROOT_DIR, ".env");
    if (fs.existsSync(envPath) && typeof process.loadEnvFile === "function") {
      process.loadEnvFile(envPath);
    }

    this.certPath = path.resolve(ROOT_DIR, process.env.ARCA_CERT || "certs/certificado.crt");
    this.keyPath = path.resolve(ROOT_DIR, process.env.ARCA_KEY || "certs/privada.key");
    this.cachePath = path.join(ROOT_DIR, "ta_cache.json");
    this.inFlight = new Map();
  }

  getCuitRepresentada(): number {
    const cuit = Number(String(process.env.ARCA_CUIT || "").replace(/\D/g, ""));
    if (!cuit) {
      throw new Error(`Falta definir ARCA_CUIT en ${path.join(ROOT_DIR, ".env")}`);
    }
    return cuit;
  }

  #generarTRA(serviceName: string): string {
    const now = new Date();
    const genTime = new Date(now.getTime() - 60_000).toISOString();
    const expTime = new Date(now.getTime() + 600_000).toISOString();
    const uniqueId = Math.floor(now.getTime() / 1000);

    return [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<loginTicketRequest version="1.0">',
      "  <header>",
      `    <uniqueId>${uniqueId}</uniqueId>`,
      `    <generationTime>${genTime}</generationTime>`,
      `    <expirationTime>${expTime}</expirationTime>`,
      "  </header>",
      `  <service>${serviceName}</service>`,
      "</loginTicketRequest>"
    ].join("\n");
  }

  #firmarTRA(xml: string): string {
    const tmpDir = os.tmpdir();
    const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const traPath = path.join(tmpDir, `tra_${suffix}.xml`);
    const cmsPath = path.join(tmpDir, `tra_${suffix}.cms`);

    try {
      fs.writeFileSync(traPath, xml, "utf8");
      execFileSync("openssl", [
        "cms", "-sign",
        "-in", traPath,
        "-out", cmsPath,
        "-signer", this.certPath,
        "-inkey", this.keyPath,
        "-outform", "DER",
        "-nodetach"
      ]);
      return fs.readFileSync(cmsPath).toString("base64");
    } finally {
      if (fs.existsSync(traPath)) fs.unlinkSync(traPath);
      if (fs.existsSync(cmsPath)) fs.unlinkSync(cmsPath);
    }
  }

  #leerCache(): CredentialsCache {
    if (!fs.existsSync(this.cachePath)) return {};
    try {
      const parsed = JSON.parse(fs.readFileSync(this.cachePath, "utf8"));
      if (parsed?.token && parsed?.sign) {
        return { ws_sr_constancia_inscripcion: parsed };
      }
      return (parsed as CredentialsCache) || {};
    } catch {
      return {};
    }
  }

  #guardarCache(serviceName: string, creds: WsaaCredentials): void {
    const actual = this.#leerCache();
    actual[serviceName] = creds;
    fs.writeFileSync(this.cachePath, JSON.stringify(actual, null, 2), "utf8");
  }

  async getCredentials(serviceName: string): Promise<WsaaCredentials> {
    this.getCuitRepresentada();

    const cache = this.#leerCache();
    const cached = cache[serviceName];
    if (cached?.token && cached?.sign && new Date(cached.expirationTime) > new Date(Date.now() + 60_000)) {
      return cached;
    }

    if (this.inFlight.has(serviceName)) {
      return this.inFlight.get(serviceName)!;
    }

    const promise = (async (): Promise<WsaaCredentials> => {
      try {
        const cmsBase64 = this.#firmarTRA(this.#generarTRA(serviceName));
        const client = await soap.createClientAsync(WSAA_WSDL, SOAP_OPTIONS);
        const [res] = await client.loginCmsAsync({ in0: cmsBase64 });

        const xml = String((res as Record<string, unknown>)?.loginCmsReturn || "");
        const token = xml.match(/<token>(.*?)<\/token>/s)?.[1];
        const sign = xml.match(/<sign>(.*?)<\/sign>/s)?.[1];
        const expirationTime = xml.match(/<expirationTime>(.*?)<\/expirationTime>/s)?.[1];

        if (!token || !sign || !expirationTime) {
          throw new Error(`Respuesta inválida de WSAA para ${serviceName}.`);
        }

        const creds: WsaaCredentials = { token, sign, expirationTime };
        this.#guardarCache(serviceName, creds);
        return creds;
      } finally {
        this.inFlight.delete(serviceName);
      }
    })();

    this.inFlight.set(serviceName, promise);
    return promise;
  }
}

export const wsaaAuth = new WsaaAuthManager();
