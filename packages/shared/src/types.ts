// ── Domicilios ──
export interface Domicilio {
  tipo: string;
  direccion: string;
  codPostal: string;
  localidad: string;
  provincia: string;
}

// ── BCRA ──
export interface BcraEndpointResult {
  ok: boolean;
  error: string | null;
  data: Record<string, unknown> | null;
  raw: Record<string, unknown> | null;
}

export interface BcraResponse {
  denominacion: string | null;
  actual: BcraEndpointResult;
  historica: BcraEndpointResult;
  cheques: BcraEndpointResult;
}

// ── Scoring ──
export interface ScoringInput {
  bcraData: {
    actual: BcraEndpointResult;
    historica: BcraEndpointResult;
    cheques: BcraEndpointResult;
  };
  estadoClave: string | null;
}

export interface ScoringResult {
  puntaje: number;
  nivel: string;
  factores: string[];
}

// ── ARCA A13 ──
export interface A13PersonaResult {
  encontrado: boolean;
  motivo?: string;
  cuit?: string;
  tipoPersona?: string | null;
  estadoClave?: string | null;
  nombrePila?: string | null;
  apellido?: string | null;
  razonSocial?: string | null;
  sexo?: string | null;
  fechaNacimiento?: string | null;
  fechaFallecimiento?: string | null;
  domicilios?: Domicilio[];
  raw?: unknown;
}

// ── ARCA A5 ──
export interface Actividad {
  codigo: number | string;
  descripcion: string;
  orden?: number;
}

export interface Impuesto {
  codigo: number | string;
  descripcion: string;
}

export interface MonotributoInfo {
  categoria: string;
  descripcion: string;
  topeAnualEstimado: number | null;
}

export interface A5ConstanciaResult {
  encontrado: boolean;
  motivo?: string;
  cuit?: string;
  nombrePila?: string | null;
  apellido?: string | null;
  razonSocial?: string | null;
  tipoPersona?: string | null;
  estadoClave?: string | null;
  fechaContratoSocial?: string | null;
  domicilioFiscal?: Domicilio | null;
  monotributo?: MonotributoInfo | null;
  actividades?: Actividad[];
  impuestos?: Impuesto[];
  raw?: unknown;
}

// ── BORA ──
export interface BoraResultado {
  titulo: string;
  seccion: string;
  fechaPublicacion: string;
  extracto: string;
  url: string;
}

export interface BoraResponse {
  terminoBuscado: string;
  total: number;
  resultados: BoraResultado[];
  error?: string;
}

// ── Informe completo ──
export interface Identidad {
  cuil: string;
  cuilFormateado: string;
  esJuridica: boolean;
  nombreCompleto: string;
  nombrePila: string | null;
  apellido: string | null;
  razonSocial: string | null;
  dni: string | null;
  sexo: string | null;
  fechaNacimiento: string | null;
  edad: number | null;
  fechaFallecimiento: string | null;
  estadoClave: string | null;
  a13Motivo?: string | null;
  domicilios: Domicilio[];
}

export interface InformeFiscal {
  encontrado: boolean;
  motivo: string | null;
  monotributo: MonotributoInfo | null;
  fechaContratoSocial: string | null;
  actividades: Actividad[];
  impuestos: Impuesto[];
}

export interface InformeCrediticio {
  scoring: ScoringResult;
  actual: BcraEndpointResult;
  historica: BcraEndpointResult;
  cheques: BcraEndpointResult;
}

export interface InformeCompleto {
  fechaConsulta: string;
  identidad: Identidad;
  fiscal: InformeFiscal;
  crediticio: InformeCrediticio;
  boletinOficial: BoraResponse;
  raw: {
    a13: unknown;
    a5: unknown;
    bcra: BcraResponse;
    bora: BoraResponse;
  };
}

// ── Monotributo ──
export interface EscalaMonotributo {
  /** Fecha ISO (YYYY-MM-DD) desde la que rige la escala. */
  vigenteDesde: string;
  /** Fecha ISO en que se obtuvo la escala de ARCA. */
  obtenidoEl: string;
  fuente: string;
  /** Tope de ingresos brutos anuales por categoría (A–K). */
  categorias: Record<string, number>;
}

export interface TopeCategoria {
  topeAnual: number;
  /** Fecha ISO desde la que rige la escala usada. */
  vigenteDesde: string;
}

// ── CUIL ──
export interface CuilExtraido {
  dni: string | null;
  sexo: string;
  esJuridica: boolean;
}
