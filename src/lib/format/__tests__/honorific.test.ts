import { describe, expect, it } from "vitest";
import {
  doctorTitle,
  formatUserTitle,
  honorificName,
  isTherapist,
  normalizeHonorificGender,
  patientReference,
} from "../honorific";

describe("honorific helpers", () => {
  it("normalizes gender correctly", () => {
    expect(normalizeHonorificGender("M")).toBe("M");
    expect(normalizeHonorificGender("Masculino")).toBe("M");
    expect(normalizeHonorificGender("F")).toBe("F");
    expect(normalizeHonorificGender("Feminino")).toBe("F");
    expect(normalizeHonorificGender("other")).toBeNull();
    expect(normalizeHonorificGender(null)).toBeNull();
  });

  it("identifies physiotherapists correctly", () => {
    expect(isTherapist({ role: "fisioterapeuta" })).toBe(true);
    expect(isTherapist({ role: "admin", roles: ["admin", "fisioterapeuta"] })).toBe(true);
    expect(isTherapist({ role: "admin", crefito: "12345-F" })).toBe(true);
    expect(isTherapist({ role: "recepcionista", roles: ["recepcionista"] })).toBe(false);
    expect(isTherapist({ role: "estagiario" })).toBe(false);
    expect(isTherapist({ role: "admin", roles: ["admin"] })).toBe(false);
    expect(isTherapist(null)).toBe(false);
  });

  it("formats title only for physiotherapists", () => {
    // Fisioterapeuta Mulher -> Dra.
    expect(
      formatUserTitle("Amanda Notoya", {
        role: "fisioterapeuta",
        gender: "F",
      }),
    ).toBe("Dra. Amanda Notoya");

    // Fisioterapeuta Homem -> Dr.
    expect(
      formatUserTitle("Rafael Minatto", {
        role: "fisioterapeuta",
        gender: "M",
      }),
    ).toBe("Dr. Rafael Minatto");

    // Admin que também é Fisioterapeuta -> Dra.
    expect(
      formatUserTitle("Amanda Notoya", {
        role: "admin",
        roles: ["admin", "fisioterapeuta"],
        gender: "F",
      }),
    ).toBe("Dra. Amanda Notoya");

    // Recepcionista -> Sem Dr.
    expect(
      formatUserTitle("Carla Recepção", {
        role: "recepcionista",
        roles: ["recepcionista"],
        gender: "F",
      }),
    ).toBe("Carla Recepção");

    // Estagiário -> Sem Dr.
    expect(
      formatUserTitle("Bruno Estágio", {
        role: "estagiario",
        gender: "M",
      }),
    ).toBe("Bruno Estágio");

    // Remove Dr. se o usuário não for fisioterapeuta mas veio com Dr. no nome
    expect(
      formatUserTitle("Dr. João Silva", {
        role: "recepcionista",
      }),
    ).toBe("João Silva");
  });
});

