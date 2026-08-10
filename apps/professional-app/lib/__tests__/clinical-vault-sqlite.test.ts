jest.mock("expo-secure-store", () => ({
  WHEN_PASSCODE_SET_THIS_DEVICE_ONLY: "whenPasscodeSetThisDeviceOnly",
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
jest.mock("expo-crypto", () => ({ randomUUID: jest.fn(() => "key") }));
jest.mock("expo-sqlite", () => ({
  openDatabaseAsync: jest.fn(),
  deleteDatabaseAsync: jest.fn(),
}));

import * as SQLite from "expo-sqlite";
import { openClinicalVaultDatabase } from "../clinical-vault-sqlite";
import { ClinicalVaultUnavailableError } from "../clinical-vault";

describe("SQLCipher clinical vault", () => {
  it("fails closed while clinical offline is not explicitly released", async () => {
    await expect(openClinicalVaultDatabase()).rejects.toBeInstanceOf(ClinicalVaultUnavailableError);
    expect(SQLite.openDatabaseAsync).not.toHaveBeenCalled();
  });
});
