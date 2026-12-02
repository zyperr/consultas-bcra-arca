import type { CuilExtraido } from "./types.js";

const PESOS: readonly number[] = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];

export function calcularCuilConPrefijo(prefijo: string, dniRaw: string | number): string | null {
  const dni8 = String(dniRaw).replace(/\D/g, "").padStart(8, "0");
  if (dni8.length !== 8) return null;

  const base = `${prefijo}${dni8}`;
  const suma = PESOS.reduce((acc, peso, idx) => acc + Number(base[idx]) * peso, 0);
  const mod = 11 - (suma % 11);

  if (mod === 10) return null;
  const verificador = mod === 11 ? 0 : mod;
  return `${base}${verificador}`;
}

export function generarCandidatosCuil(dniRaw: string | number): string[] {
  return (["20", "27", "23", "24"] as const)
    .map((prefijo) => calcularCuilConPrefijo(prefijo, dniRaw))
    .filter((c): c is string => c !== null);
}

export function formatearCuil(cuil: string | number): string {
  const limpio = String(cuil || "").replace(/\D/g, "");
  if (limpio.length !== 11) return limpio || "-";
  return `${limpio.slice(0, 2)}-${limpio.slice(2, 10)}-${limpio.slice(10)}`;
}

export function extraerDniYSexoDesdeCuil(cuil: string | number): CuilExtraido {
  const limpio = String(cuil || "").replace(/\D/g, "");
  if (limpio.length !== 11) return { dni: null, sexo: "No informado", esJuridica: false };

  const prefijo = limpio.slice(0, 2);
  const verificador = limpio.slice(10);
  const esJuridica = ["30", "33", "34"].includes(prefijo);
  const dni = esJuridica ? null : String(parseInt(limpio.slice(2, 10), 10));

  let sexo = "No informado";
  if (esJuridica) {
    sexo = "No aplica (Persona Jurídica)";
  } else if (prefijo === "20") {
    sexo = "M";
  } else if (prefijo === "27") {
    sexo = "F";
  } else if (prefijo === "23") {
    if (verificador === "9") sexo = "M";
    else if (verificador === "4") sexo = "F";
    else sexo = "M / F (Prefijo 23)";
  } else if (prefijo === "24") {
    if (verificador === "5") sexo = "M";
    else if (verificador === "0") sexo = "F";
    else sexo = "M / F (Prefijo 24)";
  }

  return { dni, sexo, esJuridica };
}
