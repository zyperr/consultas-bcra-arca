import {
  extraerDniYSexoDesdeCuil,
  formatearCuil,
  generarCandidatosCuil
} from "@informe/shared";
import type {
  A13PersonaResult,
  A5ConstanciaResult,
  BcraResponse,
  BoraResponse,
  Domicilio,
  InformeCompleto,
  ScoringResult
} from "@informe/shared";
import { ArcaA13Adapter } from "../infrastructure/adapters/ArcaA13Adapter.js";
import { ArcaA5Adapter } from "../infrastructure/adapters/ArcaA5Adapter.js";
import { BcraAdapter } from "../infrastructure/adapters/BcraAdapter.js";
import { BoraAdapter } from "../infrastructure/adapters/BoraAdapter.js";

function calcularEdad(fechaIso: string | Date | null): number | null {
  if (!fechaIso) return null;
  const iso = fechaIso instanceof Date
    ? fechaIso.toISOString().slice(0, 10)
    : String(fechaIso).slice(0, 10);

  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;

  const anio = Number(match[1]);
  const mes = Number(match[2]);
  const dia = Number(match[3]);

  const hoy = new Date();
  let edad = hoy.getFullYear() - anio;
  const mesActual = hoy.getMonth() + 1;
  if (mesActual < mes || (mesActual === mes && hoy.getDate() < dia)) {
    edad--;
  }
  return edad >= 0 ? edad : null;
}

export class ReportFacade {
  private a13 = new ArcaA13Adapter();
  private a5 = new ArcaA5Adapter();
  private bcra = new BcraAdapter();
  private bora = new BoraAdapter();

  async #resolverCuil(identificador: string | number): Promise<string> {
    const digitos = String(identificador || "").replace(/\D/g, "");
    if (digitos.length === 11) return digitos;

    if (digitos.length === 7 || digitos.length === 8) {
      try {
        const oficiales = await this.a13.buscarCuilsPorDni(digitos);
        if (oficiales.length > 0) return oficiales[0];
      } catch {
        // Fallback matemático si A13 no está disponible
      }

      const candidatos = generarCandidatosCuil(digitos);
      for (const c of candidatos) {
        const bcraProbe = await this.bcra.consultarTodo(c);
        if (bcraProbe.actual.ok || bcraProbe.historica.ok || bcraProbe.cheques.ok) {
          return c;
        }
      }
      if (candidatos.length > 0) return candidatos[0];
    }

    throw new Error("Ingresá un DNI (7-8 dígitos) o CUIT/CUIL (11 dígitos) válido.");
  }

  #calcularScoring({ bcraData, estadoClave }: { bcraData: BcraResponse; estadoClave: string | null }): ScoringResult {
    let score = 850;
    const factores: string[] = [];

    interface EntidadActual { entidad?: string; situacion: number; monto?: number; diasAtrasoPago?: number; }
    interface PeriodoActual { entidades?: EntidadActual[]; }

    const ultEntidades: EntidadActual[] =
      ((bcraData.actual.data as { periodos?: PeriodoActual[] })?.periodos?.[0]?.entidades) ?? [];

    for (const e of ultEntidades) {
      if (e.situacion >= 4) {
        score -= 260;
        factores.push(`Situación ${e.situacion} activa en ${e.entidad}`);
      } else if (e.situacion === 3) {
        score -= 170;
        factores.push(`Situación 3 activa en ${e.entidad}`);
      } else if (e.situacion === 2) {
        score -= 80;
        factores.push(`Atraso leve (Sit. 2) en ${e.entidad}`);
      }
      if ((e.diasAtrasoPago ?? 0) > 30) {
        score -= Math.min(120, Math.floor((e.diasAtrasoPago ?? 0) / 2));
      }
    }

    const periodosHist =
      ((bcraData.historica.data as { periodos?: PeriodoActual[] })?.periodos) ?? [];
    let peorHist = 1;
    for (const p of periodosHist) {
      for (const e of p.entidades ?? []) {
        if ((e.situacion ?? 1) > peorHist) peorHist = e.situacion;
      }
    }
    if (peorHist >= 3 && ultEntidades.every((e) => (e.situacion ?? 1) < peorHist)) {
      score -= peorHist * 25;
      factores.push(`Antecedente histórico en Situación ${peorHist}`);
    }

    const causales = (bcraData.cheques.data as { causales?: unknown[] })?.causales ?? [];
    if (causales.length > 0) {
      score -= 180;
      factores.push("Registra cheques rechazados en BCRA");
    }

    if (estadoClave === "ACTIVO") {
      score += 45;
      factores.push("Clave fiscal ACTIVA en ARCA");
    }

    const finalScore = Math.max(1, Math.min(999, Math.round(score)));
    let nivel = "Excelente";
    if (finalScore < 350) nivel = "Riesgo Alto";
    else if (finalScore < 550) nivel = "Riesgo Moderado";
    else if (finalScore < 750) nivel = "Bueno";

    return { puntaje: finalScore, nivel, factores };
  }

  async generarInforme(identificador: string | number): Promise<InformeCompleto> {
    const cuil = await this.#resolverCuil(identificador);

    const [resA13, resA5, resBcra, resBora] = await Promise.allSettled([
      this.a13.consultarPersona(cuil),
      this.a5.consultarConstancia(cuil),
      this.bcra.consultarTodo(cuil),
      this.bora.buscar(cuil)
    ]);

    if (resA13.status === "rejected") console.warn("[A13 Warning]:", resA13.reason?.message ?? resA13.reason);
    if (resA5.status === "rejected") console.warn("[A5 Warning]:", resA5.reason?.message ?? resA5.reason);
    if (resBcra.status === "rejected") console.warn("[BCRA Warning]:", resBcra.reason?.message ?? resBcra.reason);

    const a13: A13PersonaResult = resA13.status === "fulfilled"
      ? resA13.value
      : { encontrado: false, motivo: resA13.reason?.message, raw: { error: resA13.reason?.message } };
    const a5: A5ConstanciaResult = resA5.status === "fulfilled"
      ? resA5.value
      : { encontrado: false, motivo: resA5.reason?.message, raw: { error: resA5.reason?.message } };
    const bcra: BcraResponse = resBcra.status === "fulfilled"
      ? resBcra.value
      : { denominacion: null, actual: { ok: false, error: null, data: null, raw: null }, historica: { ok: false, error: null, data: null, raw: null }, cheques: { ok: false, error: null, data: null, raw: null } };
    let bora: BoraResponse = resBora.status === "fulfilled"
      ? resBora.value
      : { terminoBuscado: formatearCuil(cuil), total: 0, resultados: [], error: resBora.reason?.message };

    const inferido = extraerDniYSexoDesdeCuil(cuil);
    const esJuridica = (a13.tipoPersona || a5.tipoPersona) === "JURIDICA" || inferido.esJuridica;

    const nombrePila = a13.nombrePila || a5.nombrePila || null;
    const apellido = a13.apellido || a5.apellido || null;
    const razonSocial = a13.razonSocial || a5.razonSocial || null;

    let nombreCompleto = razonSocial || [apellido, nombrePila].filter(Boolean).join(", ");
    if (!nombreCompleto && bcra.denominacion) {
      nombreCompleto = bcra.denominacion;
    }

    if (bora.total === 0 && nombreCompleto) {
      try {
        const limpio = nombreCompleto.replace(/,/g, " ").replace(/\s+/g, " ").trim();
        const boraNombre = await this.bora.buscar(limpio);
        if (boraNombre.total > 0) bora = boraNombre;
      } catch {
        // Ignorar fallo en búsqueda secundaria
      }
    }

    const domiciliosMap = new Map<string, Domicilio>();
    for (const d of a13.domicilios ?? []) {
      domiciliosMap.set(`${d.tipo}-${d.direccion}-${d.codPostal}`, d);
    }
    if (a5.domicilioFiscal) {
      const df = a5.domicilioFiscal;
      domiciliosMap.set(`${df.tipo}-${df.direccion}-${df.codPostal}`, df);
    }

    const fechaNacimiento = a13.fechaNacimiento ?? null;
    const estadoClave = a13.estadoClave || a5.estadoClave || null;

    return {
      fechaConsulta: new Date().toISOString(),
      identidad: {
        cuil,
        cuilFormateado: formatearCuil(cuil),
        esJuridica,
        nombreCompleto: nombreCompleto || "Sin denominación",
        nombrePila,
        apellido,
        razonSocial,
        dni: inferido.dni,
        sexo: a13.sexo || inferido.sexo,
        fechaNacimiento,
        edad: calcularEdad(fechaNacimiento),
        fechaFallecimiento: a13.fechaFallecimiento ?? null,
        estadoClave,
        a13Motivo: !a13.encontrado ? (a13.motivo ?? null) : null,
        domicilios: Array.from(domiciliosMap.values())
      },
      fiscal: {
        encontrado: a5.encontrado,
        motivo: a5.motivo ?? null,
        monotributo: a5.monotributo ?? null,
        fechaContratoSocial: a5.fechaContratoSocial ?? null,
        actividades: a5.actividades ?? [],
        impuestos: a5.impuestos ?? []
      },
      crediticio: {
        scoring: this.#calcularScoring({ bcraData: bcra, estadoClave }),
        actual: bcra.actual,
        historica: bcra.historica,
        cheques: bcra.cheques
      },
      boletinOficial: bora,
      raw: { a13: a13.raw, a5: a5.raw, bcra, bora }
    };
  }
}
