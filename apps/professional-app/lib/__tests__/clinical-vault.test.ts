jest.mock("expo-secure-store", () => ({
  WHEN_PASSCODE_SET_THIS_DEVICE_ONLY: "whenPasscodeSetThisDeviceOnly",
  setItemAsync: jest.fn().mockResolvedValue(undefined),
  getItemAsync: jest.fn().mockResolvedValue("registered"),
  deleteItemAsync: jest.fn().mockResolvedValue(undefined),
}));

import * as SecureStore from "expo-secure-store";
import { ClinicalVault } from "../clinical-vault";

describe("ClinicalVault", () => {
  it("stores only the protected sentinel during registration", async () => {
    const vault = new ClinicalVault();
    await vault.register();

    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
      "@fisioflow/clinical-vault/sentinel-v1",
      "registered",
      expect.objectContaining({ requireAuthentication: true }),
    );
    expect(vault.status()).toMatchObject({ registered: true, unlocked: false, clinicalOfflineEnabled: false });
  });

  it("fails closed even when a valid lease is supplied while the feature flag is off", async () => {
    const vault = new ClinicalVault();
    const unlocked = await vault.unlock({
      deviceId: "device-1",
      userId: "user-1",
      tenantId: "tenant-1",
      issuedAt: "2026-08-10T00:00:00.000Z",
      expiresAt: "2026-08-20T00:00:00.000Z",
      revokedAt: null,
      lastAuthenticatedAt: "2026-08-10T00:00:00.000Z",
      capabilities: ["clinical.offline"],
    });

    expect(unlocked).toBe(false);
    expect(vault.status().reason).toBe("not_registered");
  });

  it("clears the sentinel and locks the in-memory session", async () => {
    const vault = new ClinicalVault();
    await vault.register();
    await vault.clear();

    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(
      "@fisioflow/clinical-vault/sentinel-v1",
      expect.objectContaining({ keychainService: "com.fisioflow.professional.clinical-vault" }),
    );
    expect(vault.status()).toMatchObject({ registered: false, unlocked: false });
  });
});
