function normalizeText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function normalizeZenFisioAppointmentStatus(value) {
  const text = normalizeText(value);
  if (text.includes("avaliacao")) return "avaliacao";
  if (text.includes("cancel")) return "cancelado";
  if (text.includes("faltou") && text.includes("sem aviso")) return "faltou_sem_aviso";
  if (text.includes("faltou") && (text.includes("aviso previo") || text.includes("com aviso"))) {
    return "faltou_com_aviso";
  }
  if (text.includes("faltou")) return "faltou";
  if (text.includes("nao atendido") && text.includes("sem cobranca")) {
    return "nao_atendido_sem_cobranca";
  }
  if (text.includes("nao atendido")) return "nao_atendido";
  if (text.includes("remarcar")) return "remarcar";
  if (text.includes("confirm")) return "presenca_confirmada";
  if (text.includes("atendido")) return "atendido";
  return "agendado";
}

export function classifyZenFisioCalendarEvent(event) {
  const status = normalizeText(event?.status);
  if (status === "aniversario") return "birthday_reminder";
  if (status === "holiday" || status.includes("horario bloqueado")) return "blocked_slot";
  return "appointment";
}

export function rememberZenFisioDryRunPatient({
  patientsByName,
  patientsByZenId,
  normalizedName,
  zenPatientId,
}) {
  const patientId = `DRY_PATIENT:${normalizedName}`;
  patientsByName.set(normalizedName, patientId);
  if (zenPatientId) patientsByZenId.set(zenPatientId, patientId);
  return patientId;
}

function parseCalendarTimestamp(value) {
  const match = String(value ?? "").match(
    /^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2})(?::(\d{2}))?/,
  );
  if (!match) return null;
  return {
    date: match[1],
    time: `${match[2]}:${match[3] ?? "00"}`,
  };
}

export function toZenFisioBlockedSlot(event) {
  if (classifyZenFisioCalendarEvent(event) !== "blocked_slot") return null;
  const start = parseCalendarTimestamp(event?.start);
  if (!start) return null;
  const end = parseCalendarTimestamp(event?.end);
  const isAllDay = event?.allDay === true || event?.all_day === true;
  const title = String(event?.title ?? event?.blocking_reason ?? event?.status ?? "Bloqueio").trim();
  const originalStatus = String(event?.status ?? "").trim();
  const externalId = event?.id == null ? "" : ` | appointment_id: ${event.id}`;
  const reason = `ZenFisio: ${title} | Status original: ${originalStatus}${externalId}`.slice(0, 200);
  return {
    date: start.date,
    startTime: isAllDay ? "00:00:00" : start.time,
    endTime: isAllDay ? "23:59:00" : (end?.time ?? start.time),
    isAllDay,
    reason,
  };
}
