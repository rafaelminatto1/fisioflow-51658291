export type HonorificGender = "M" | "F" | null;

export function normalizeHonorificGender(value: unknown): HonorificGender {
  if (typeof value !== "string") return null;
  const first = value.trim().toLowerCase()[0];
  if (first === "m") return "M";
  if (first === "f") return "F";
  return null;
}

export function doctorTitle(gender?: HonorificGender): "Dr." | "Dra." {
  return gender === "F" ? "Dra." : "Dr.";
}

export function honorificName(name: string, gender?: HonorificGender): string {
  return `${doctorTitle(gender)} ${name.trim() || "-"}`;
}

export function patientReference(name: string, gender?: HonorificGender): string {
  const article = gender === "M" ? "do paciente" : gender === "F" ? "da paciente" : "do paciente";
  return `${article} ${name.trim() || "-"}`;
}

/**
 * Checks if the user/profile is a physiotherapist (or has CREFITO).
 * Only physiotherapists are titled Dr./Dra.
 */
export function isTherapist(profile?: {
  role?: string | null;
  roles?: string[] | null;
  crefito?: string | null;
} | null): boolean {
  if (!profile) return false;
  if (profile.role === "fisioterapeuta") return true;
  if (Array.isArray(profile.roles) && profile.roles.includes("fisioterapeuta")) return true;
  if (typeof profile.crefito === "string" && profile.crefito.trim() !== "") return true;
  return false;
}

/**
 * Returns formatted display name with "Dr." / "Dra." ONLY if the user is a physiotherapist.
 * Non-physiotherapists (recepcionista, estagiario, etc.) return only their clean name.
 */
export function formatUserTitle(
  name: string,
  profile?: {
    role?: string | null;
    roles?: string[] | null;
    gender?: string | null;
    crefito?: string | null;
  } | null,
): string {
  const cleanName = name.trim() || "Usuário";
  if (!isTherapist(profile)) {
    // Remove accidental hardcoded Dr./Dra. if user is not a therapist
    return cleanName.replace(/^Dr(a)?\.\s+/i, "");
  }
  const gender = normalizeHonorificGender(profile?.gender);
  const title = doctorTitle(gender);
  if (/^Dr(a)?\.\s+/i.test(cleanName)) {
    return cleanName.replace(/^Dr(a)?\.\s+/i, `${title} `);
  }
  return `${title} ${cleanName}`;
}

