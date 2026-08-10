import { describe, expect, it } from "vitest";
import { filterContraindicatedExercises } from "./ExerciseSafetyValidator";

describe("filterContraindicatedExercises", () => {
  it("bloqueia contraindicação estruturada sem depender de acentos", () => {
    const result = filterContraindicatedExercises(
      [
        { id: "a", pathologiesContraindicated: ["Pós-operatório de joelho"] },
        { id: "b", pathologiesContraindicated: ["ombro"] },
      ],
      ["pos operatorio de joelho"],
    );

    expect(result.blockedIds).toEqual(["a"]);
    expect(result.allowed.map((exercise) => exercise.id)).toEqual(["b"]);
  });

  it("não bloqueia quando não existe condição estruturada", () => {
    const result = filterContraindicatedExercises(
      [{ id: "a", icd10Codes: ["M54.5"] }],
      ["dor lombar inespecífica"],
    );

    expect(result.blockedIds).toEqual([]);
  });
});
