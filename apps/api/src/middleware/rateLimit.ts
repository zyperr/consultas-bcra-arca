import type { Request, RequestHandler } from "express";

interface Bucket {
  /** Inicio (ms) de la ventana a la que corresponde `current`. */
  start: number;
  current: number;
  previous: number;
}

export interface ConsumoResultado {
  allowed: boolean;
  /** Requests que todavía caben en la ventana actual (estimado). */
  remaining: number;
  /** Si fue rechazado: ms hasta que entra una request más. */
  retryAfterMs: number;
}

/**
 * Sliding window counter: por cada cliente guarda dos contadores, el de la ventana actual y el
 * de la anterior, y estima las requests de los últimos `windowMs` ponderando la anterior según
 * cuánto de la ventana actual ya transcurrió:
 *
 *   estimado = anterior × (1 − transcurrido / ventana) + actual
 *
 * Usa memoria constante por cliente y evita la ráfaga doble en el borde de una ventana fija.
 * Las requests rechazadas no se cuentan.
 */
export class SlidingWindowCounter {
  readonly #buckets = new Map<string, Bucket>();

  constructor(
    private readonly max: number,
    private readonly windowMs: number,
    private readonly now: () => number = Date.now
  ) {}

  get size(): number {
    return this.#buckets.size;
  }

  consume(key: string): ConsumoResultado {
    const t = this.now();
    const start = Math.floor(t / this.windowMs) * this.windowMs;

    let b = this.#buckets.get(key);
    if (!b) {
      b = { start, current: 0, previous: 0 };
      this.#buckets.set(key, b);
    } else if (b.start !== start) {
      // Pasó una ventana: la actual pasa a ser la anterior. Si pasó más de una, la anterior queda vacía.
      b.previous = start - b.start === this.windowMs ? b.current : 0;
      b.current = 0;
      b.start = start;
    }

    const peso = 1 - (t - start) / this.windowMs;
    const estimado = b.previous * peso + b.current;

    if (estimado + 1 > this.max) {
      return { allowed: false, remaining: 0, retryAfterMs: this.#esperaMs(b, t) };
    }

    b.current += 1;
    return { allowed: true, remaining: Math.max(0, Math.floor(this.max - estimado - 1)), retryAfterMs: 0 };
  }

  /** Borra los clientes sin actividad en las dos últimas ventanas. */
  sweep(): void {
    const t = this.now();
    for (const [key, b] of this.#buckets) {
      if (t - b.start >= 2 * this.windowMs) this.#buckets.delete(key);
    }
  }

  #esperaMs(b: Bucket, t: number): number {
    const W = this.windowMs;
    // Desfase (ms desde el inicio de una ventana) a partir del cual cabe una request más,
    // dados los contadores `prev` y `cur`; null si ni siquiera cabe en esa ventana.
    const desfase = (prev: number, cur: number): number | null => {
      if (cur + 1 > this.max) return null;
      if (prev === 0) return 0;
      return Math.max(0, W * (1 - (this.max - cur - 1) / prev));
    };

    const enEstaVentana = desfase(b.previous, b.current);
    const fin = enEstaVentana !== null ? b.start + enEstaVentana : b.start + W + (desfase(b.current, 0) ?? W);
    return Math.max(1, Math.ceil(fin - t));
  }
}

export interface RateLimitOptions {
  /** Máximo de requests por ventana y cliente. Con 0 o menos, el límite queda desactivado. */
  max: number;
  windowMs: number;
  key?: (req: Request) => string;
  now?: () => number;
}

export function rateLimit(options: RateLimitOptions): RequestHandler {
  const { max, windowMs, key, now } = options;
  if (max <= 0) return (_req, _res, next) => next();

  const counter = new SlidingWindowCounter(max, windowMs, now);
  setInterval(() => counter.sweep(), windowMs).unref();

  return (req, res, next) => {
    const resultado = counter.consume(key ? key(req) : (req.ip ?? "desconocido"));
    res.setHeader("RateLimit-Limit", String(max));
    res.setHeader("RateLimit-Remaining", String(resultado.remaining));

    if (!resultado.allowed) {
      const segundos = Math.ceil(resultado.retryAfterMs / 1000);
      res.setHeader("Retry-After", String(segundos));
      res.status(429).json({ ok: false, error: `Demasiadas consultas. Probá de nuevo en ${segundos} s.` });
      return;
    }
    next();
  };
}

function leerNumero(nombre: string, porDefecto: number): number {
  const valor = process.env[nombre];
  if (valor === undefined || valor.trim() === "") return porDefecto;
  const n = Number(valor);
  if (Number.isFinite(n) && n >= 0) return n;
  console.warn(`[RateLimit] ${nombre}="${valor}" no es válido; se usa ${porDefecto}.`);
  return porDefecto;
}

/** Límite configurable por entorno: RATE_LIMIT_MAX (10) y RATE_LIMIT_WINDOW_SECONDS (60). */
export function rateLimitDesdeEnv(): RequestHandler {
  const max = Math.floor(leerNumero("RATE_LIMIT_MAX", 10));
  const segundos = leerNumero("RATE_LIMIT_WINDOW_SECONDS", 60) || 60;

  console.log(
    max > 0
      ? `[RateLimit] ${max} consultas cada ${segundos} s por IP.`
      : "[RateLimit] desactivado (RATE_LIMIT_MAX=0)."
  );
  return rateLimit({ max, windowMs: segundos * 1000 });
}
