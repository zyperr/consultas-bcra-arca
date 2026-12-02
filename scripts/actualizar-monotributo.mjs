// Actualiza las escalas del monotributo leyendo la página oficial de ARCA.
//
// Uso:
//   node scripts/actualizar-monotributo.mjs                 # descarga y guarda
//   node scripts/actualizar-monotributo.mjs --dry-run       # muestra sin guardar
//   node scripts/actualizar-monotributo.mjs --file p.html   # usa un HTML guardado a mano
//   node scripts/actualizar-monotributo.mjs --solo-generar  # regenera el .ts desde el JSON
//
// Fuente de verdad:  packages/shared/data/monotributo-escalas.json
// Archivo generado:  packages/shared/src/monotributo-escalas.generated.ts (no editar a mano)

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const JSON_PATH = path.join(ROOT, "packages/shared/data/monotributo-escalas.json");
const TS_PATH = path.join(ROOT, "packages/shared/src/monotributo-escalas.generated.ts");
const URL_ARCA = "https://www.afip.gob.ar/Monotributo/categorias.asp";
const CATEGORIAS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K"];

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const soloGenerar = args.includes("--solo-generar");
const fileIdx = args.indexOf("--file");
const archivo = fileIdx >= 0 ? args[fileIdx + 1] : null;

function aTexto(html) {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function parsearMonto(texto) {
  const limpio = texto.replace(/[^\d.,]/g, "").replace(/\./g, "").replace(",", ".");
  const n = Number(limpio);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function extraerEscala(html) {
  const m = aTexto(html).match(/Valores de aplicaci\S{1,10}n desde el (\d{1,2})\/(\d{1,2})\/(\d{4})/i);
  if (!m) throw new Error('No encontré la frase "Valores de aplicación desde el d/mm/aaaa" en la página.');
  const [, d, mes, anio] = m;
  const vigenteDesde = `${anio}-${mes.padStart(2, "0")}-${d.padStart(2, "0")}`;

  const categorias = {};
  for (const fila of html.match(/<tr[\s>][\s\S]*?<\/tr>/gi) ?? []) {
    const celdas = [...fila.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((c) => aTexto(c[1]));
    // Solo se leen categoría (col. 0) e ingresos brutos (col. 1): las columnas siguientes
    // llevan celdas combinadas (rowspan) y su posición cambia de una fila a otra.
    if (!/^[A-K]$/.test(celdas[0] ?? "") || categorias[celdas[0]] !== undefined) continue;
    const monto = parsearMonto(celdas[1] ?? "");
    if (monto) categorias[celdas[0]] = monto;
  }

  const faltan = CATEGORIAS.filter((c) => categorias[c] === undefined);
  if (faltan.length) throw new Error(`Faltan categorías en la tabla: ${faltan.join(", ")}.`);
  for (let i = 1; i < CATEGORIAS.length; i++) {
    if (categorias[CATEGORIAS[i]] <= categorias[CATEGORIAS[i - 1]]) {
      throw new Error(`Los topes no crecen de ${CATEGORIAS[i - 1]} a ${CATEGORIAS[i]}: la tabla cambió de formato.`);
    }
  }

  return {
    vigenteDesde,
    obtenidoEl: new Date().toISOString().slice(0, 10),
    fuente: URL_ARCA,
    categorias: Object.fromEntries(CATEGORIAS.map((c) => [c, categorias[c]]))
  };
}

function generarTs(data) {
  return [
    "// AUTO-GENERADO por scripts/actualizar-monotributo.mjs a partir de data/monotributo-escalas.json.",
    "// No editar a mano: ejecutar `pnpm monotributo:update`.",
    'import type { EscalaMonotributo } from "./types.js";',
    "",
    `export const ESCALAS_MONOTRIBUTO: readonly EscalaMonotributo[] = ${JSON.stringify(data.escalas, null, 2)};`,
    ""
  ].join("\n");
}

async function obtenerHtml() {
  if (archivo) return fs.readFileSync(archivo);
  const res = await fetch(URL_ARCA, {
    headers: { "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36" },
    signal: AbortSignal.timeout(20_000)
  }).catch((err) => {
    throw new Error(`No pude descargar ${URL_ARCA} (${err.message}). Guardá la página con Ctrl+S y usá --file.`);
  });
  if (!res.ok) throw new Error(`ARCA respondió HTTP ${res.status}. Guardá la página con Ctrl+S y usá --file.`);
  return Buffer.from(await res.arrayBuffer());
}

async function main() {
  const data = JSON.parse(fs.readFileSync(JSON_PATH, "utf8"));

  if (!soloGenerar) {
    const html = new TextDecoder("windows-1252").decode(await obtenerHtml());
    const nueva = extraerEscala(html);
    const idx = data.escalas.findIndex((e) => e.vigenteDesde === nueva.vigenteDesde);
    if (idx >= 0) data.escalas[idx] = nueva;
    else data.escalas.push(nueva);
    data.escalas.sort((a, b) => b.vigenteDesde.localeCompare(a.vigenteDesde));

    console.log(`Escala vigente desde ${nueva.vigenteDesde} (${idx >= 0 ? "actualizada" : "nueva"}):`);
    for (const c of CATEGORIAS) console.log(`  ${c}: ${nueva.categorias[c].toLocaleString("es-AR", { minimumFractionDigits: 2 })}`);
  }

  if (dryRun) {
    console.log("\n--dry-run: no se escribió ningún archivo.");
    return;
  }
  fs.writeFileSync(JSON_PATH, `${JSON.stringify(data, null, 2)}\n`, "utf8");
  fs.writeFileSync(TS_PATH, generarTs(data), "utf8");
  console.log(`\nGuardado: ${path.relative(ROOT, JSON_PATH)} y ${path.relative(ROOT, TS_PATH)}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(`Error: ${err.message}`);
    process.exit(1);
  });
}
