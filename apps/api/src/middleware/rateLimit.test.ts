import { test } from "node:test";
import assert from "node:assert/strict";
import type { Request, Response } from "express";
import { SlidingWindowCounter, rateLimit } from "./rateLimit.js";

const W = 60_000;

function reloj(inicial = 0) {
  let t = inicial;
  return { now: () => t, set: (v: number) => { t = v; } };
}

function consumir(c: SlidingWindowCounter, veces: number, key = "a") {
  return Array.from({ length: veces }, () => c.consume(key).allowed);
}

test("permite hasta el máximo y rechaza la siguiente dentro de la ventana", () => {
  const r = reloj(1_000);
  const c = new SlidingWindowCounter(3, W, r.now);
  assert.deepEqual(consumir(c, 4), [true, true, true, false]);
});

test("cada clave tiene su propio contador", () => {
  const r = reloj(1_000);
  const c = new SlidingWindowCounter(1, W, r.now);
  assert.equal(c.consume("a").allowed, true);
  assert.equal(c.consume("a").allowed, false);
  assert.equal(c.consume("b").allowed, true);
});

test("no permite la ráfaga doble en el borde de la ventana", () => {
  const r = reloj(50_000);
  const c = new SlidingWindowCounter(10, W, r.now);
  assert.equal(consumir(c, 10).every(Boolean), true);
  r.set(60_000); // empieza la ventana siguiente: las 10 anteriores todavía pesan por completo
  assert.equal(c.consume("a").allowed, false);
});

test("las requests de la ventana anterior pesan menos a medida que avanza la actual", () => {
  const r = reloj(50_000);
  const c = new SlidingWindowCounter(10, W, r.now);
  consumir(c, 10);
  r.set(90_000); // mitad de la ventana: la anterior pesa 0,5, o sea 5 requests
  assert.deepEqual(consumir(c, 6), [true, true, true, true, true, false]);
});

test("pasada más de una ventana sin actividad, el contador arranca limpio", () => {
  const r = reloj(50_000);
  const c = new SlidingWindowCounter(2, W, r.now);
  consumir(c, 2);
  r.set(50_000 + 3 * W);
  assert.deepEqual(consumir(c, 3), [true, true, false]);
});

test("retryAfterMs es exacto: un ms antes se rechaza y justo al cumplirse se permite", () => {
  const r = reloj(50_000);
  const c = new SlidingWindowCounter(10, W, r.now);
  consumir(c, 10);
  const { allowed, retryAfterMs } = c.consume("a");
  assert.equal(allowed, false);
  assert.ok(retryAfterMs > 0);

  r.set(50_000 + retryAfterMs - 1);
  assert.equal(c.consume("a").allowed, false);
  r.set(50_000 + retryAfterMs);
  assert.equal(c.consume("a").allowed, true);
});

test("retryAfterMs también es exacto cuando la espera cae dentro de la ventana actual", () => {
  const r = reloj(50_000);
  const c = new SlidingWindowCounter(10, W, r.now);
  consumir(c, 10);
  r.set(W + 1_000); // ventana nueva, con 1 s transcurrido y 10 en la anterior
  const { allowed, retryAfterMs } = c.consume("a");
  assert.equal(allowed, false);

  r.set(W + 1_000 + retryAfterMs - 1);
  assert.equal(c.consume("a").allowed, false);
  r.set(W + 1_000 + retryAfterMs);
  assert.equal(c.consume("a").allowed, true);
});

test("remaining refleja lo que queda", () => {
  const r = reloj(1_000);
  const c = new SlidingWindowCounter(3, W, r.now);
  assert.equal(c.consume("a").remaining, 2);
  assert.equal(c.consume("a").remaining, 1);
  assert.equal(c.consume("a").remaining, 0);
});

test("sweep borra solo los clientes inactivos hace dos ventanas o más", () => {
  const r = reloj(0);
  const c = new SlidingWindowCounter(5, W, r.now);
  c.consume("viejo");
  r.set(W + 1);
  c.consume("reciente");
  r.set(2 * W + 1);
  c.sweep();
  assert.equal(c.size, 1);
});

function respuestaFalsa() {
  const res = {
    headers: {} as Record<string, string>,
    statusCode: 200,
    body: undefined as unknown,
    setHeader(k: string, v: string) { this.headers[k] = v; },
    status(code: number) { this.statusCode = code; return this; },
    json(b: unknown) { this.body = b; }
  };
  return res;
}

test("el middleware responde 429 con Retry-After y el formato de error de la API", () => {
  const r = reloj(1_000);
  const mw = rateLimit({ max: 1, windowMs: W, now: r.now });
  const req = { ip: "1.2.3.4" } as Request;

  let pasadas = 0;
  mw(req, respuestaFalsa() as unknown as Response, () => { pasadas++; });
  const res = respuestaFalsa();
  mw(req, res as unknown as Response, () => { pasadas++; });

  assert.equal(pasadas, 1);
  assert.equal(res.statusCode, 429);
  assert.equal((res.body as { ok: boolean }).ok, false);
  assert.match(String((res.body as { error: string }).error), /Demasiadas consultas/);
  assert.ok(Number(res.headers["Retry-After"]) >= 1);
  assert.equal(res.headers["RateLimit-Limit"], "1");
});

test("con max 0 el límite queda desactivado", () => {
  const mw = rateLimit({ max: 0, windowMs: W });
  let pasadas = 0;
  for (let i = 0; i < 50; i++) {
    mw({ ip: "x" } as Request, respuestaFalsa() as unknown as Response, () => { pasadas++; });
  }
  assert.equal(pasadas, 50);
});
