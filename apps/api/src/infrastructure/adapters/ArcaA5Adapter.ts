import soap from "soap";
import { obtenerTopeCategoria } from "@informe/shared";
import type { A5ConstanciaResult, Actividad, Impuesto } from "@informe/shared";
import { wsaaAuth } from "../wsaa/WsaaAuthManager.js";

const SERVICE_NAME = "ws_sr_constancia_inscripcion";
const WSDL_URL = "https://aws.afip.gov.ar/sr-padron/webservices/personaServiceA5?WSDL";
const SOAP_OPTIONS = { wsdl_headers: { "User-Agent": "Mozilla/5.0" } };

export class ArcaA5Adapter {
  async consultarConstancia(cuit: string): Promise<A5ConstanciaResult> {
    const { token, sign } = await wsaaAuth.getCredentials(SERVICE_NAME);
    const client = await soap.createClientAsync(WSDL_URL, SOAP_OPTIONS);

    const [res] = await client.getPersona_v2Async({
      token,
      sign,
      cuitRepresentada: wsaaAuth.getCuitRepresentada(),
      idPersona: Number(cuit)
    });

    const ret = (res as Record<string, unknown>)?.personaReturn as Record<string, unknown> | undefined;
    if (!ret || ret.errorConstancia) {
      const rawErr = (ret?.errorConstancia as Record<string, unknown>)?.error;
      const motivo = Array.isArray(rawErr)
        ? rawErr.join(" | ")
        : String(rawErr || "Sin constancia de inscripción activa");
      return { encontrado: false, motivo, raw: ret };
    }

    const gral = (ret.datosGenerales as Record<string, unknown>) || {};
    const mono = ret.datosMonotributo as Record<string, unknown> | null;
    const regGral = ret.datosRegimenGeneral as Record<string, unknown> | null;

    const actividadesRaw = (mono?.actividad || regGral?.actividad || []) as Record<string, unknown>[];
    const actividadesArr = Array.isArray(actividadesRaw) ? actividadesRaw : [actividadesRaw];
    const actividades: Actividad[] = actividadesArr.map((a) => ({
      codigo: a.idActividad as number,
      descripcion: a.descripcionActividad as string,
      orden: a.orden as number
    }));

    const impuestosRaw = (regGral?.impuesto || mono?.impuesto || []) as Record<string, unknown>[];
    const impuestosArr = Array.isArray(impuestosRaw) ? impuestosRaw : [impuestosRaw];
    const impuestos: Impuesto[] = impuestosArr.map((i) => ({
      codigo: i.idImpuesto as number,
      descripcion: i.descripcionImpuesto as string
    }));

    const catMono = (mono?.categoriaMonotributo as Record<string, unknown>)?.idCategoria as string | null ?? null;
    const topeInfo = catMono ? obtenerTopeCategoria(catMono) : null;

    return {
      encontrado: true,
      cuit: String(gral.idPersona),
      nombrePila: (gral.nombre as string) || null,
      apellido: (gral.apellido as string) || null,
      razonSocial: (gral.razonSocial as string) || null,
      tipoPersona: (gral.tipoPersona as string) || null,
      estadoClave: (gral.estadoClave as string) || null,
      fechaContratoSocial: gral.fechaContratoSocial ? String(gral.fechaContratoSocial).slice(0, 10) : null,
      domicilioFiscal: gral.domicilioFiscal
        ? {
            tipo: "FISCAL",
            direccion: (gral.domicilioFiscal as Record<string, unknown>).direccion as string || "-",
            codPostal: (gral.domicilioFiscal as Record<string, unknown>).codPostal as string || "-",
            localidad: (gral.domicilioFiscal as Record<string, unknown>).localidad as string || "-",
            provincia: (gral.domicilioFiscal as Record<string, unknown>).descripcionProvincia as string || "-"
          }
        : null,
      monotributo: catMono
        ? {
            categoria: catMono,
            descripcion: (mono?.categoriaMonotributo as Record<string, unknown>)?.descripcionCategoria as string,
            topeAnualEstimado: topeInfo?.topeAnual ?? null
          }
        : null,
      actividades,
      impuestos,
      raw: ret
    };
  }
}
