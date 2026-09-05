// Cofre AES-GCM para tokens sensíveis (Wave E — T050).
// Requer variável de ambiente `CRYPTO_KEY_v1` (base64, 32 bytes = 256-bit key).
// Rotaciona via `CRYPTO_KEY_v2` etc.; `token_key_version` no DB indica qual versão foi usada.
import type { Env } from '../types/env';

const ALGORITHM = 'AES-GCM';
const KEY_BYTES = 32; // 256-bit
const IV_BYTES = 12; // 96-bit nonce (recomendado para GCM)
const TAG_BYTES = 16; // 128-bit auth tag

export type CryptoEnvelope = {
  v: number; // versão da chave (1, 2, ...)
  iv: string; // base64
  ct: string; // base64 (ciphertext + auth tag concatenados)
};

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

async function deriveKey(env: Env, version: number): Promise<CryptoKey> {
  const keyName = `CRYPTO_KEY_v${version}`;
  const b64 = env[keyName as keyof Env];
  if (!b64 || typeof b64 !== 'string') {
    throw new Error(`Crypto key ${keyName} not configured`);
  }
  const raw = base64ToBytes(b64);
  if (raw.length !== KEY_BYTES) {
    throw new Error(`Crypto key ${keyName} must be ${KEY_BYTES} bytes (base64 of 32 bytes)`);
  }
  return crypto.subtle.importKey('raw', raw, { name: ALGORITHM }, false, ['encrypt', 'decrypt']);
}

/**
 * Criptografa um plaintext (refresh token) e devolve envelope versionado.
 * O nonce (IV) é aleatório a cada chamada.
 */
export async function encryptToken(
  env: Env,
  plaintext: string,
  version = 1
): Promise<CryptoEnvelope> {
  const key = await deriveKey(env, version);
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const encoded = new TextEncoder().encode(plaintext);
  const ciphertext = await crypto.subtle.encrypt(
    { name: ALGORITHM, iv },
    key,
    encoded
  );
  // ciphertext já inclui o auth tag no final (Web Crypto API)
  return {
    v: version,
    iv: bytesToBase64(iv),
    ct: bytesToBase64(new Uint8Array(ciphertext)),
  };
}

/**
 * Descriptografa um envelope versionado.
 * Lança se a versão da chave não estiver configurada ou se o tag falhar.
 */
export async function decryptToken(env: Env, envelope: CryptoEnvelope): Promise<string> {
  if (!envelope || typeof envelope !== 'object') {
    throw new Error('Invalid crypto envelope');
  }
  const version = envelope.v ?? 1;
  const key = await deriveKey(env, version);
  const iv = base64ToBytes(envelope.iv);
  const ct = base64ToBytes(envelope.ct);
  try {
    const plaintext = await crypto.subtle.decrypt(
      { name: ALGORITHM, iv },
      key,
      ct
    );
    return new TextDecoder().decode(plaintext);
  } catch {
    throw new Error('Decryption failed (auth tag mismatch or wrong key version)');
  }
}

/**
 * Verifica se as chaves necessárias estão configuradas no ambiente.
 */
export function checkCryptoKeys(env: Env, maxVersion = 1): { ok: boolean; missing: string[] } {
  const missing: string[] = [];
  for (let v = 1; v <= maxVersion; v++) {
    if (!env[`CRYPTO_KEY_v${v}` as keyof Env]) {
      missing.push(`CRYPTO_KEY_v${v}`);
    }
  }
  return { ok: missing.length === 0, missing };
}

/**
 * Helper para migrar envelopes antigos para a versão atual (re-encrypt).
 * Usado em job de rotação de chaves.
 */
export async function rotateEnvelope(
  env: Env,
  envelope: CryptoEnvelope,
  targetVersion: number
): Promise<CryptoEnvelope> {
  const plaintext = await decryptToken(env, envelope);
  return encryptToken(env, plaintext, targetVersion);
}