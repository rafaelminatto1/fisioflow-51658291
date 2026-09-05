const TOKEN_BYTES = 32;
const HEX_TOKEN_PATTERN = /^[a-f0-9]{64}$/;

export type PatientCalendarLinkState = {
  expiresAt: Date | string | null;
  revokedAt: Date | string | null;
};

export type PatientCalendarLinkValidity = 'valid' | 'expired' | 'revoked';

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function generatePatientCalendarToken(): string {
  const bytes = new Uint8Array(TOKEN_BYTES);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

export async function hashPatientCalendarToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return bytesToHex(new Uint8Array(digest));
}

export function constantTimeEqual(left: string, right: string): boolean {
  const leftBytes = new TextEncoder().encode(left);
  const rightBytes = new TextEncoder().encode(right);
  const length = Math.max(leftBytes.length, rightBytes.length);
  let difference = leftBytes.length ^ rightBytes.length;

  for (let index = 0; index < length; index += 1) {
    difference |= (leftBytes[index] ?? 0) ^ (rightBytes[index] ?? 0);
  }

  return difference === 0;
}

export function validatePatientCalendarLink(
  link: PatientCalendarLinkState,
  now = new Date()
): PatientCalendarLinkValidity {
  if (link.revokedAt !== null) return 'revoked';
  if (link.expiresAt !== null && new Date(link.expiresAt).getTime() <= now.getTime()) {
    return 'expired';
  }
  return 'valid';
}

export function buildPatientCalendarActionUrl(baseUrl: string, token: string): string {
  if (!HEX_TOKEN_PATTERN.test(token)) {
    throw new TypeError('Invalid patient calendar token');
  }
  return new URL(`/c/${token}`, baseUrl).toString();
}
