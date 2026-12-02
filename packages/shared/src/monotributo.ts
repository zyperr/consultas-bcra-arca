import { ESCALAS_MONOTRIBUTO } from "./monotributo-escalas.generated.js";
import type { EscalaMonotributo, TopeCategoria } from "./types.js";

/**
 * Devuelve la escala vigente a la fecha indicada (por defecto, hoy):
 * la más reciente cuyo `vigenteDesde` sea menor o igual a esa fecha.
 * Las escalas se cargan con `pnpm monotributo:update`.
 */
export function obtenerEscalaVigente(fecha: Date = new Date()): EscalaMonotributo | null {
  const hoy = fecha.toISOString().slice(0, 10);
  const candidatas = ESCALAS_MONOTRIBUTO.filter((e) => e.vigenteDesde <= hoy);
  return candidatas.reduce<EscalaMonotributo | null>(
    (mejor, e) => (!mejor || e.vigenteDesde > mejor.vigenteDesde ? e : mejor),
    null
  );
}

export function obtenerTopeCategoria(
  categoria: string | null | undefined,
  fecha: Date = new Date()
): TopeCategoria | null {
  const letra = String(categoria || "").trim().toUpperCase();
  const escala = obtenerEscalaVigente(fecha);
  const topeAnual = escala?.categorias[letra];
  if (!escala || topeAnual === undefined) return null;
  return { topeAnual, vigenteDesde: escala.vigenteDesde };
}
