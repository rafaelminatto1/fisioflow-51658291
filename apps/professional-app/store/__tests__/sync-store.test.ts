jest.mock("@react-native-async-storage/async-storage", () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
}));

import { ClinicalOfflineUnavailableError, isClinicalMutation } from "../sync-store";

describe("offline sync safety", () => {
  it("classifies only note mutations as clinical", () => {
    expect(isClinicalMutation("/api/notes/note-1")).toBe(true);
    expect(isClinicalMutation("/api/notes")).toBe(true);
    expect(isClinicalMutation("/api/exercises")).toBe(false);
    expect(isClinicalMutation("/api/notes-index")).toBe(false);
  });

  it("exposes a specific fail-closed error", () => {
    expect(new ClinicalOfflineUnavailableError().name).toBe("ClinicalOfflineUnavailableError");
  });
});
