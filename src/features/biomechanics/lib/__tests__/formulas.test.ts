/**
 * Property-based tests for the biomechanics pure formulas module.
 *
 * Framework: Vitest + fast-check 4.5.3
 *
 * Properties verified:
 *   Feature: Salto,      Property 1 — monotonicity of jump height
 *   Feature: Salto,      Property 2 — peakPowerW always finite
 *   Feature: Marcha,     Property 1 — kvert & kleg always > 0
 *   Feature: Goniometria,Property 1 — angle always in [0, 180], never NaN
 */

import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import {
  calcJumpMetrics,
  calcGaitMetrics,
  calcGoniometryAngle,
  type JumpInput,
  type GaitInput,
  type Point2D,
} from "../formulas";

// ─── Unit tests (deterministic examples) ──────────────────────────────────────

describe("calcJumpMetrics — unit tests", () => {
  it("returns error when landingFrame <= takeoffFrame", () => {
    const result = calcJumpMetrics({ takeoffFrame: 10, landingFrame: 5, fps: 30, massKg: 70 });
    expect(result.valid).toBe(false);
  });

  it("returns error when fps is out of range", () => {
    const result = calcJumpMetrics({ takeoffFrame: 0, landingFrame: 10, fps: 10, massKg: 70 });
    expect(result.valid).toBe(false);
  });

  it("computes Bosco 1983 height correctly for a known input", () => {
    // tf = 30 frames / 60 fps = 0.5 s
    // h = 9.81 × 0.25 / 8 = 0.3066 m ≈ 30.66 cm
    const result = calcJumpMetrics({ takeoffFrame: 0, landingFrame: 30, fps: 60, massKg: 70 });
    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.flightTimeSec).toBeCloseTo(0.5, 5);
      expect(result.jumpHeightM).toBeCloseTo((9.81 * 0.25) / 8, 5);
    }
  });

  it("computes Sayers 1999 power correctly for a known input", () => {
    // tf = 0.5s, h = 30.66 cm
    // PP = 60.7 × 30.66 + 45.3 × 80 − 2055 = 1861.1 + 3624 − 2055 = 3430.1
    const result = calcJumpMetrics({ takeoffFrame: 0, landingFrame: 30, fps: 60, massKg: 80 });
    expect(result.valid).toBe(true);
    if (result.valid) {
      const expected = 60.7 * result.jumpHeightCm + 45.3 * 80 - 2055;
      expect(result.peakPowerW).toBeCloseTo(expected, 4);
    }
  });
});

describe("calcGaitMetrics — unit tests", () => {
  it("returns error when tcSec is zero", () => {
    const result = calcGaitMetrics({
      tcSec: 0,
      tfSec: 0.15,
      massKg: 70,
      legLengthM: 0.9,
      speedMs: 3,
    });
    expect(result.valid).toBe(false);
  });

  it("computes deltaYM correctly for known input", () => {
    // tc = 0.25s → deltaY = 9.81 × 0.0625 / π² ≈ 0.0621 m
    const result = calcGaitMetrics({
      tcSec: 0.25,
      tfSec: 0.15,
      massKg: 70,
      legLengthM: 1.0,
      speedMs: 3.0,
    });
    expect(result.valid).toBe(true);
    if (result.valid) {
      const expected = (9.81 * 0.25 * 0.25) / (Math.PI * Math.PI);
      expect(result.deltaYM).toBeCloseTo(expected, 6);
    }
  });

  it("returns error when legLength is insufficient for speed/tc combination", () => {
    // v × tc / 2 = 50 × 1 / 2 = 25 > L0 = 1.0 → inner < 0
    const result = calcGaitMetrics({
      tcSec: 1.0,
      tfSec: 0.1,
      massKg: 70,
      legLengthM: 1.0,
      speedMs: 50,
    });
    expect(result.valid).toBe(false);
  });
});

describe("calcGoniometryAngle — unit tests", () => {
  it("returns 90° for a right angle", () => {
    const a: Point2D = { x: 1, y: 0 };
    const b: Point2D = { x: 0, y: 0 };
    const c: Point2D = { x: 0, y: 1 };
    const { angleDeg } = calcGoniometryAngle(a, b, c);
    expect(angleDeg).toBeCloseTo(90, 5);
  });

  it("returns 180° for collinear points (straight line)", () => {
    const a: Point2D = { x: -1, y: 0 };
    const b: Point2D = { x: 0, y: 0 };
    const c: Point2D = { x: 1, y: 0 };
    const { angleDeg } = calcGoniometryAngle(a, b, c);
    expect(angleDeg).toBeCloseTo(180, 5);
  });

  it("returns 0° when A and C are at the same direction from B", () => {
    const a: Point2D = { x: 1, y: 0 };
    const b: Point2D = { x: 0, y: 0 };
    const c: Point2D = { x: 2, y: 0 };
    const { angleDeg } = calcGoniometryAngle(a, b, c);
    expect(angleDeg).toBeCloseTo(0, 5);
  });

  it("returns 0 (not NaN) when B coincides with A (degenerate)", () => {
    const b: Point2D = { x: 0, y: 0 };
    const { angleDeg } = calcGoniometryAngle({ x: 0, y: 0 }, b, { x: 1, y: 1 });
    expect(Number.isNaN(angleDeg)).toBe(false);
    expect(angleDeg).toBe(0);
  });
});

// ─── Property-based tests ─────────────────────────────────────────────────────

describe("Property-based tests", () => {
  // Feature: Salto, Property 1: para fps e massa fixos, flightFrames+1 implica jumpHeightM maior
  it(
    "Feature: Salto, Property 1: maior número de frames de voo → maior altura de salto",
    () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 24, max: 480 }), // fps
          fc.integer({ min: 1, max: 999 }), // flightFrames
          fc.float({ min: Math.fround(20), max: Math.fround(300), noNaN: true }), // massKg
          (fps, flightFrames, massKg) => {
            const base = calcJumpMetrics({
              takeoffFrame: 0,
              landingFrame: flightFrames,
              fps,
              massKg,
            });
            const more = calcJumpMetrics({
              takeoffFrame: 0,
              landingFrame: flightFrames + 1,
              fps,
              massKg,
            });
            // Both must be valid (fps in [24,480], flightFrames >= 1 means landingFrame > takeoffFrame)
            if (base.valid && more.valid) {
              expect(more.jumpHeightM).toBeGreaterThan(base.jumpHeightM);
            }
          },
        ),
        { numRuns: 500 },
      );
    },
  );

  // Feature: Salto, Property 2: peakPowerW é sempre finito (não NaN, não Infinity) para inputs válidos
  it(
    "Feature: Salto, Property 2: peakPowerW sempre finito para inputs válidos",
    () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 24, max: 480 }), // fps
          fc.integer({ min: 1, max: 1000 }), // flightFrames
          fc.float({ min: Math.fround(20), max: Math.fround(300), noNaN: true }), // massKg
          (fps, flightFrames, massKg) => {
            const result = calcJumpMetrics({
              takeoffFrame: 0,
              landingFrame: flightFrames,
              fps,
              massKg,
            });
            if (result.valid) {
              expect(Number.isNaN(result.peakPowerW)).toBe(false);
              expect(Number.isFinite(result.peakPowerW)).toBe(true);
            }
          },
        ),
        { numRuns: 500 },
      );
    },
  );

  // Feature: Marcha, Property 1: kvertKNm e klegKNm sempre > 0 para inputs fisicamente plausíveis
  it(
    "Feature: Marcha, Property 1: kvertKNm e klegKNm sempre > 0 para tc ∈ [0.1, 0.45], tf ∈ [0.05, 0.4], massKg ∈ [40, 120]",
    () => {
      // fc.float requires 32-bit float boundaries (fast-check 4.x)
      fc.assert(
        fc.property(
          fc.float({ min: Math.fround(0.1), max: Math.fround(0.45), noNaN: true }), // tcSec
          fc.float({ min: Math.fround(0.05), max: Math.fround(0.4), noNaN: true }), // tfSec
          fc.float({ min: Math.fround(40), max: Math.fround(120), noNaN: true }), // massKg
          fc.float({ min: Math.fround(0.7), max: Math.fround(1.2), noNaN: true }), // legLengthM
          fc.float({ min: Math.fround(1.0), max: Math.fround(6.0), noNaN: true }), // speedMs
          (tcSec, tfSec, massKg, legLengthM, speedMs) => {
            const result = calcGaitMetrics({ tcSec, tfSec, massKg, legLengthM, speedMs });
            if (result.valid) {
              expect(result.kvertKNm).toBeGreaterThan(0);
              expect(result.klegKNm).toBeGreaterThan(0);
            }
          },
        ),
        { numRuns: 500 },
      );
    },
  );

  // Feature: Goniometria, Property 1: ângulo calculado sempre em [0, 180] e nunca NaN para quaisquer pontos distintos
  it(
    "Feature: Goniometria, Property 1: ângulo sempre em [0, 180] e nunca NaN para quaisquer pontos",
    () => {
      // fc.float requires 32-bit float boundaries (fast-check 4.x)
      fc.assert(
        fc.property(
          fc.float({ min: Math.fround(-1e6), max: Math.fround(1e6), noNaN: true }), // ax
          fc.float({ min: Math.fround(-1e6), max: Math.fround(1e6), noNaN: true }), // ay
          fc.float({ min: Math.fround(-1e6), max: Math.fround(1e6), noNaN: true }), // bx
          fc.float({ min: Math.fround(-1e6), max: Math.fround(1e6), noNaN: true }), // by
          fc.float({ min: Math.fround(-1e6), max: Math.fround(1e6), noNaN: true }), // cx
          fc.float({ min: Math.fround(-1e6), max: Math.fround(1e6), noNaN: true }), // cy
          (ax, ay, bx, by, cx, cy) => {
            const result = calcGoniometryAngle(
              { x: ax, y: ay },
              { x: bx, y: by },
              { x: cx, y: cy },
            );
            expect(Number.isNaN(result.angleDeg)).toBe(false);
            expect(result.angleDeg).toBeGreaterThanOrEqual(0);
            expect(result.angleDeg).toBeLessThanOrEqual(180);
          },
        ),
        { numRuns: 1000 },
      );
    },
  );
});
