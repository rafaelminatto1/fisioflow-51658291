/**
 * Biomechanics pure formulas module
 *
 * Implements:
 *  - calcJumpMetrics  (Bosco 1983 + Sayers 1999)
 *  - calcGaitMetrics  (Morin 2005 spring-mass model)
 *  - calcGoniometryAngle (dot-product / arc-cosine)
 *
 * All functions are pure (no side-effects) and validated with Zod 4.
 */

import { z } from "zod";

// ─── Constants ────────────────────────────────────────────────────────────────

const G = 9.81; // m/s² — standard gravitational acceleration

// ─── Jump (Vertical) ─────────────────────────────────────────────────────────

export const JumpInputSchema = z
  .object({
    takeoffFrame: z.number().int().nonnegative(),
    landingFrame: z.number().int().nonnegative(),
    fps: z.number().min(24).max(480),
    massKg: z.number().min(20).max(300),
  })
  .refine((d) => d.landingFrame > d.takeoffFrame, {
    message: "landingFrame deve ser maior que takeoffFrame",
    path: ["landingFrame"],
  });

export type JumpInput = z.infer<typeof JumpInputSchema>;

export interface JumpMetrics {
  flightTimeSec: number; // tf = (landingFrame - takeoffFrame) / fps
  jumpHeightM: number; // h = g × tf² / 8        (Bosco 1983)
  jumpHeightCm: number; // h × 100
  peakPowerW: number; // PP = 60.7×h_cm + 45.3×mass − 2055  (Sayers 1999)
  valid: true;
}

export interface JumpMetricsError {
  valid: false;
  reason: string;
}

/**
 * Calcula métricas de salto vertical.
 *
 * Bosco 1983: h = g × tf² / 8
 * Sayers 1999: PP = 60.7 × h_cm + 45.3 × mass − 2055
 */
export function calcJumpMetrics(input: JumpInput): JumpMetrics | JumpMetricsError {
  const parsed = JumpInputSchema.safeParse(input);
  if (!parsed.success) {
    return { valid: false, reason: parsed.error.issues[0]?.message ?? "Input inválido" };
  }

  const { takeoffFrame, landingFrame, fps, massKg } = parsed.data;

  const flightTimeSec = (landingFrame - takeoffFrame) / fps;
  if (flightTimeSec <= 0) {
    return { valid: false, reason: "Tempo de voo deve ser positivo" };
  }

  const jumpHeightM = (G * flightTimeSec * flightTimeSec) / 8;
  const jumpHeightCm = jumpHeightM * 100;
  const peakPowerW = 60.7 * jumpHeightCm + 45.3 * massKg - 2055;

  return { valid: true, flightTimeSec, jumpHeightM, jumpHeightCm, peakPowerW };
}

// ─── Gait / Running (Morin 2005 spring-mass model) ────────────────────────────

export const GaitInputSchema = z.object({
  tcSec: z.number().positive(), // contact time (s)
  tfSec: z.number().nonnegative(), // flight time (s)
  massKg: z.number().min(20).max(300),
  legLengthM: z.number().min(0.5).max(1.5),
  speedMs: z.number().nonnegative(), // running speed (m/s)
});

export type GaitInput = z.infer<typeof GaitInputSchema>;

export interface GaitMetrics {
  cadenceStepsPerMin: number; // 120 / (tc + tf)           [steps/min bilateral]
  deltaYM: number; // g × tc² / π²              [CoM oscillation — Morin 2005]
  fmaxN: number; // π × m × g × (tc+tf) / tc  [peak GRF]
  kvertKNm: number; // Fmax / deltaY / 1000       [vertical stiffness]
  deltaLM: number; // L0 − √(L0² − (v×tc/2)²)  [leg compression]
  klegKNm: number; // Fmax / deltaL / 1000       [leg stiffness]
  valid: true;
}

export interface GaitMetricsError {
  valid: false;
  reason: string;
}

/**
 * Calcula métricas do modelo spring-mass (Morin 2005).
 *
 * Correção em relação ao código legado:
 * - `oscillationCm` usava tc² mas rotulava incorretamente como "oscilação CoM em cm"
 * - O correto é deltaY = g × tc² / π²  (derivado do modelo spring-mass)
 * - A nova função retorna `deltaYM` em metros — sem conversão para cm
 */
export function calcGaitMetrics(input: GaitInput): GaitMetrics | GaitMetricsError {
  const parsed = GaitInputSchema.safeParse(input);
  if (!parsed.success) {
    return { valid: false, reason: parsed.error.issues[0]?.message ?? "Input inválido" };
  }

  const { tcSec, tfSec, massKg, legLengthM: L0, speedMs: v } = parsed.data;

  const cadenceStepsPerMin = 120 / (tcSec + tfSec);

  // Vertical CoM oscillation during stance (spring-mass model)
  const deltaYM = (G * tcSec * tcSec) / (Math.PI * Math.PI);

  // Peak ground reaction force (spring-mass model)
  const fmaxN = (Math.PI * massKg * G * (tcSec + tfSec)) / tcSec;

  // Vertical stiffness (N/m → kN/m)
  const kvertKNm = fmaxN / deltaYM / 1000;

  // Leg compression
  const halfContact = (v * tcSec) / 2;
  const inner = L0 * L0 - halfContact * halfContact;
  if (inner < 0) {
    return {
      valid: false,
      reason: "Comprimento do membro insuficiente para a velocidade e tc fornecidos",
    };
  }
  const deltaLM = L0 - Math.sqrt(inner);
  if (deltaLM <= 0) {
    return {
      valid: false,
      reason: "deltaL ≤ 0: verifique velocidade e comprimento do membro",
    };
  }

  // Leg stiffness (N/m → kN/m)
  const klegKNm = fmaxN / deltaLM / 1000;

  return {
    valid: true,
    cadenceStepsPerMin,
    deltaYM,
    fmaxN,
    kvertKNm,
    deltaLM,
    klegKNm,
  };
}

// ─── Goniometry ───────────────────────────────────────────────────────────────

export interface Point2D {
  x: number;
  y: number;
}

export interface GoniometryResult {
  angleDeg: number; // angle at vertex B, degrees [0, 180] — never NaN
  vectorAB: Point2D;
  vectorCB: Point2D;
}

/**
 * Calculates the angle at vertex B between rays BA and BC.
 *
 * Uses dot-product / arc-cosine. Result is clamped to [-1, 1] before acos
 * to avoid NaN from floating-point rounding. Degenerate inputs (coincident
 * points, zero-length vectors) return angleDeg = 0.
 *
 * Guaranteed: result ∈ [0, 180] and never NaN.
 */
export function calcGoniometryAngle(a: Point2D, b: Point2D, c: Point2D): GoniometryResult {
  const ab: Point2D = { x: a.x - b.x, y: a.y - b.y };
  const cb: Point2D = { x: c.x - b.x, y: c.y - b.y };

  const dot = ab.x * cb.x + ab.y * cb.y;
  const magAB = Math.hypot(ab.x, ab.y);
  const magCB = Math.hypot(cb.x, cb.y);

  // Guard against degenerate (zero-length) vectors
  if (magAB === 0 || magCB === 0) {
    return { angleDeg: 0, vectorAB: ab, vectorCB: cb };
  }

  const cosTheta = dot / (magAB * magCB);
  // Clamp to [-1, 1] to guard against floating-point overflow
  const angleDeg = (Math.acos(Math.max(-1, Math.min(1, cosTheta))) * 180) / Math.PI;

  return { angleDeg, vectorAB: ab, vectorCB: cb };
}

// ─── Legacy-compat helpers (used by panels / useGoniometer outside of features/) ─

/**
 * @deprecated Use calcGoniometryAngle instead.
 * Kept for backward compat with useGoniometer and legacy panels.
 */
export function calcAngle(center: Point2D, p1: Point2D, p2: Point2D): number {
  return calcGoniometryAngle(p1, center, p2).angleDeg;
}

/** Power zone classification (Sayers 1999 ranges). */
export function powerZone(watts: number): { label: string; color: string } {
  if (watts >= 4000) return { label: "Alta Potência", color: "text-green-500" };
  if (watts >= 2500) return { label: "Moderada", color: "text-blue-400" };
  return { label: "Baixa Potência", color: "text-slate-400" };
}

/** Vertical oscillation zone classification (Morin 2005). */
export function oscillationZone(cm: number): { label: string; color: string; bg: string } {
  if (cm <= 6) return { label: "Ótima", color: "text-green-500", bg: "bg-green-500/10" };
  if (cm <= 10) return { label: "Normal", color: "text-blue-500", bg: "bg-blue-500/10" };
  return { label: "Elevada", color: "text-amber-500", bg: "bg-amber-500/10" };
}

/** Cadence zone classification (steps/min). */
export function cadenceZone(spm: number): { label: string; color: string } {
  if (spm >= 170) return { label: "Alta cadência", color: "text-green-500" };
  if (spm >= 150) return { label: "Normal", color: "text-blue-400" };
  return { label: "Baixa cadência", color: "text-amber-500" };
}
