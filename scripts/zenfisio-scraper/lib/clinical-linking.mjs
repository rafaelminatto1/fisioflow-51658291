export function selectZenFisioSessionCandidate(candidates, appointmentId) {
  if (appointmentId) {
    const exact = candidates.find((candidate) => candidate.appointment_id === appointmentId);
    if (exact) return exact;
  }
  const unlinked = candidates
    .filter((candidate) => candidate.appointment_id == null)
    .sort((a, b) => Number(a.distance_seconds ?? 0) - Number(b.distance_seconds ?? 0));
  return unlinked[0] ?? null;
}

export function planZenFisioSessionMerge({
  existingObservation,
  sourceObservation,
  existingAppointmentId,
  appointmentId,
}) {
  const existing = String(existingObservation ?? '').trim();
  const source = String(sourceObservation ?? '').trim();
  return {
    writeObservation: existing.length === 0 && source.length > 0,
    linkAppointment: Boolean(appointmentId && !existingAppointmentId),
    conflict: existing.length > 0 && source.length > 0 && existing !== source,
  };
}

export function stripZenFisioNextSessionLabel(value) {
  return String(value ?? '')
    .replace(/^[\t ]*Próxima[\t ]+Sessão[\t ]*(?:\r?\n|$)/gimu, '')
    .replace(/[\t ]*Próxima[\t ]+Sessão[\t ]*/giu, ' ')
    .replace(/\r\n/g, '\n')
    .replace(/[\t ]+\n/g, '\n')
    .replace(/[\t ]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
