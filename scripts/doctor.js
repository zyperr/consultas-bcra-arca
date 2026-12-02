import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const checks = [];
const ok = (msg) => checks.push(`  [OK]   ${msg}`);
const fail = (msg) => checks.push(`  [FAIL] ${msg}`);

// 1. Verificar ARCA_CUIT
const cuit = String(process.env.ARCA_CUIT || "").replace(/\D/g, "");
if (cuit.length === 11) {
  ok(`ARCA_CUIT configurado (${cuit})`);
} else {
  fail("ARCA_CUIT faltante o inválido en .env (debe tener 11 dígitos)");
}

// 2. Verificar OpenSSL
try {
  const version = execFileSync("openssl", ["version"], { encoding: "utf8" }).trim();
  ok(`OpenSSL disponible (${version})`);
} catch {
  fail("OpenSSL no encontrado en el PATH del sistema");
}

// 3. Verificar archivos de certificados y vigencia
const certPath = path.resolve(ROOT, process.env.ARCA_CERT || "certs/certificado.crt");
const keyPath = path.resolve(ROOT, process.env.ARCA_KEY || "certs/privada.key");

if (fs.existsSync(keyPath)) {
  ok(`Clave privada encontrada (${path.relative(ROOT, keyPath)})`);
} else {
  fail(`No existe la clave privada en ${path.relative(ROOT, keyPath)}`);
}

if (fs.existsSync(certPath)) {
  try {
    const endDateRaw = execFileSync(
      "openssl",
      ["x509", "-in", certPath, "-noout", "-enddate"],
      { encoding: "utf8" }
    ).trim();
    const fechaStr = endDateRaw.replace("notAfter=", "");
    const expira = new Date(fechaStr);
    if (expira > new Date()) {
      ok(`Certificado X.509 válido (vence: ${expira.toLocaleDateString("es-AR")})`);
    } else {
      fail(`El certificado expiró el ${expira.toLocaleDateString("es-AR")}`);
    }
  } catch {
    fail("El archivo certificado.crt no es un certificado X.509 válido");
  }
} else {
  fail(`No existe el certificado en ${path.relative(ROOT, certPath)}`);
}

console.log("\nDiagnóstico del entorno Informe BCRA + ARCA + BORA:\n");
console.log(checks.join("\n"));
console.log("");

if (checks.some((c) => c.includes("[FAIL]"))) {
  process.exit(1);
}