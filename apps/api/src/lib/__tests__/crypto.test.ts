import { describe, it, expect } from "vitest";
import {
  encryptToken,
  decryptToken,
  checkCryptoKeys,
  rotateEnvelope,
  type CryptoEnvelope,
} from "../crypto";

// Mock Env com chaves base64 de 32 bytes (256 bits)
// 32 bytes base64 = 44 chars (com padding ==)
// "abcdefghijklmnopqrstuvwxyz123456" = 32 chars → 32 bytes UTF-8 → base64
const TEST_KEY_V1 = "YWJjZGVmZ2hpamtsbW5vcHFyc3R1dnd4eXoxMjM0NTY="; // base64 de 32 bytes exatos
const TEST_KEY_V2 = "YWJjZGVmZ2hpamtsbW5vcHFyc3R1dnd4eXoxMjM0NTc="; // base64 de 32 bytes exatos (diff final)

const mockEnv = {
  CRYPTO_KEY_v1: TEST_KEY_V1,
  CRYPTO_KEY_v2: TEST_KEY_V2,
} as Record<string, string>;

describe("crypto envelope (AES-GCM)", () => {
  it("encrypts and decrypts a token round-trip", async () => {
    const plaintext = "ya29.a0AfH6SMCx-refresh-token-example-12345";
    const envelope = await encryptToken(mockEnv as any, plaintext, 1);
    expect(envelope.v).toBe(1);
    expect(envelope.iv).toMatch(/^[A-Za-z0-9+/]+={0,2}$/);
    expect(envelope.ct).toMatch(/^[A-Za-z0-9+/]+={0,2}$/);

    const decrypted = await decryptToken(mockEnv as any, envelope);
    expect(decrypted).toBe(plaintext);
  });

  it("produces different IV/ciphertext each call (non-deterministic)", async () => {
    const plaintext = "same-token";
    const e1 = await encryptToken(mockEnv as any, plaintext, 1);
    const e2 = await encryptToken(mockEnv as any, plaintext, 1);
    expect(e1.iv).not.toBe(e2.iv);
    expect(e1.ct).not.toBe(e2.ct);
    // mas ambos descriptografam para o mesmo plaintext
    expect(await decryptToken(mockEnv as any, e1)).toBe(plaintext);
    expect(await decryptToken(mockEnv as any, e2)).toBe(plaintext);
  });

  it("fails to decrypt with wrong key version", async () => {
    const envelope = await encryptToken(mockEnv as any, "token", 1);
    // same length (32 bytes base64) but different content
    const badEnv = { CRYPTO_KEY_v1: "YWJjZGVmZ2hpamtsbW5vcHFyc3R1dnd4eXoxMjM0NTc=" } as Record<string, string>;
    await expect(decryptToken(badEnv as any, envelope)).rejects.toThrow("Decryption failed");
  });

  it("checkCryptoKeys reports missing versions", () => {
    expect(checkCryptoKeys({} as any, 2)).toEqual({ ok: false, missing: ["CRYPTO_KEY_v1", "CRYPTO_KEY_v2"] });
    expect(checkCryptoKeys(mockEnv as any, 1)).toEqual({ ok: true, missing: [] });
    expect(checkCryptoKeys(mockEnv as any, 2)).toEqual({ ok: true, missing: [] });
    expect(checkCryptoKeys(mockEnv as any, 3)).toEqual({ ok: false, missing: ["CRYPTO_KEY_v3"] });
  });

  it("rotates envelope from v1 to v2", async () => {
    const envelopeV1 = await encryptToken(mockEnv as any, "rotate-me", 1);
    const envelopeV2 = await rotateEnvelope(mockEnv as any, envelopeV1, 2);
    expect(envelopeV2.v).toBe(2);
    expect(envelopeV2.iv).not.toBe(envelopeV1.iv);
    expect(await decryptToken(mockEnv as any, envelopeV2)).toBe("rotate-me");
  });

  it("rejects malformed envelope", async () => {
    await expect(decryptToken(mockEnv as any, { v: 1, iv: "bad", ct: "bad" } as CryptoEnvelope)).rejects.toThrow(
      "Decryption failed"
    );
    await expect(decryptToken(mockEnv as any, null as any)).rejects.toThrow("Invalid crypto envelope");
  });
});