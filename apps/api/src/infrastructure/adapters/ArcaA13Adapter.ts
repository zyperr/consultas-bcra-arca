import soap from "soap";
import type { A13PersonaResult, Domicilio } from "@informe/shared";
import { wsaaAuth } from "../wsaa/WsaaAuthManager.js";

const SERVICE_NAME = "ws_sr_padron_a13";
const WSDL_URL = "https://aws.afip.gov.ar/sr-padron/webservices/personaServiceA13?WSDL";
const SOAP_OPTIONS = { wsdl_headers: { "User-Agent": "Mozilla/5.0" } };

function normalizarFechaIso(valor: unknown): string | null {
  if (!valor) return null;
  if (valor instanceof Date && !Number.isNaN(valor.getTime())) {
    return valor.toISOString().slice(0, 10);
  }
  const str = String(valor).trim();
  const match = str.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : null;
}

export class ArcaA13Adapter {
  async buscarCuilsPorDni(documento: string | number): Promise<string[]> {
    const { token, sign } = await wsaaAuth.getCredentials(SERVICE_NAME);
    const client = await soap.createClientAsync(WSDL_URL, SOAP_OPTIONS);

    const [res] = await client.getIdPersonaListByDocumentoAsync({
      token,
      sign,
      cuitRepresentada: wsaaAuth.getCuitRepresentada(),
      documento: String(documento).replace(/\D/g, "")
    });

    const ids = (res as Record<string, unknown>)?.idPersonaListReturn as Record<string, unknown> | undefined;
    const idPersona = ids?.idPersona;
    if (!idPersona) return [];
    return (Array.isArray(idPersona) ? idPersona : [idPersona]).map(String);
  }

  async consultarPersona(cuit: string): Promise<A13PersonaResult> {
    const { token, sign } = await wsaaAuth.getCredentials(SERVICE_NAME);
    const client = await soap.createClientAsync(WSDL_URL, SOAP_OPTIONS);

    const [res] = await client.getPersonaAsync({
      token,
      sign,
      cuitRepresentada: wsaaAuth.getCuitRepresentada(),
      idPersona: Number(cuit)
    });

    const personaReturn = (res as Record<string, unknown>)?.personaReturn as Record<string, unknown> | undefined;
    const p = personaReturn?.persona as Record<string, unknown> | undefined;
    if (!p) {
      return { encontrado: false, motivo: "Sin datos en Padrón A13", raw: res };
    }

    const domiciliosRaw = p.domicilio
      ? (Array.isArray(p.domicilio) ? p.domicilio : [p.domicilio])
      : [];
    const domicilios: Domicilio[] = domiciliosRaw.map((d: Record<string, unknown>) => ({
      tipo: (d.tipoDomicilio as string) || "DECLARADO",
      direccion: (d.direccion as string) || "-",
      codPostal: (d.codigoPostal as string) || "-",
      localidad: (d.localidad as string) || "-",
      provincia: (d.descripcionProvincia as string) || "-"
    }));

    return {
      encontrado: true,
      cuit: String(p.idPersona),
      tipoPersona: (p.tipoPersona as string) || null,
      estadoClave: (p.estadoClave as string) || null,
      nombrePila: (p.nombre as string) || null,
      apellido: (p.apellido as string) || null,
      razonSocial: (p.razonSocial as string) || null,
      sexo: (p.sexo as string) || null,
      fechaNacimiento: normalizarFechaIso(p.fechaNacimiento),
      fechaFallecimiento: normalizarFechaIso(p.fechaFallecimiento),
      domicilios,
      raw: res
    };
  }
}
