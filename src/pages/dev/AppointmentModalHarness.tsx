import React from "react";
// Os mesmos CSS que a pagina Schedule carrega — sem eles o harness mede o
// FullCalendar "nu", que nao reproduz o conflito de altura de slot.
import "@/styles/bundles/schedule.css";
import "@/styles/schedule.css";
import { AppointmentModal } from "@/components/schedule/AppointmentModal";
import ScheduleCalendar from "@/components/schedule/ScheduleCalendar";
import { AppointmentPaymentDialog } from "@/components/schedule/AppointmentModal/AppointmentPaymentDialog";
import { AppointmentRecurrenceDialog } from "@/components/schedule/AppointmentModal/AppointmentRecurrenceDialog";
import { AppointmentSeriesDialog } from "@/components/schedule/AppointmentModal/AppointmentSeriesDialog";
import type { Patient } from "@/types";
import type { RecurringConfig } from "@/types/appointment";

const PACIENTE = {
  id: "22222222-2222-2222-2222-222222222222",
  name: "Diego Costa",
  full_name: "Diego Costa",
  birthDate: "1992-03-14",
  gender: "masculino",
  phone: "11999990000",
  status: "active",
  session_value: 180,
} as unknown as Patient;

const TERAPEUTAS = [
  { id: "33333333-3333-3333-3333-333333333333", name: "Rafael Moretti", crefito: "CREFITO-3/12345" },
  { id: "44444444-4444-4444-4444-444444444444", name: "Marina Lopes" },
];

const RECORRENCIA: RecurringConfig = {
  days: [
    { day: 2, time: "10:00" },
    { day: 4, time: "10:00" },
  ],
  endType: "sessions",
  sessions: 10,
  endDate: "",
};

/**
 * Monta o modal (ou um dos diálogos filhos) sem login e sem rede, só para o
 * teste de screenshot conferir o layout em 1280px e em 375px.
 */
export function AppointmentModalHarness() {
  const view = new URLSearchParams(window.location.search).get("view") ?? "modal";

  if (view === "pagamento") {
    return (
      <AppointmentPaymentDialog
        open
        onOpenChange={() => {}}
        value={{ status: "pending", amount: 0, method: "", installments: 1, packageId: null }}
        onConfirm={() => {}}
        onClear={() => {}}
        patientId={PACIENTE.id}
        patientName="Diego Costa"
        sessionValue={180}
        subtitle="sessão de 26/08 às 16:00"
      />
    );
  }

  if (view === "recorrencia") {
    return (
      <AppointmentRecurrenceDialog
        open
        onOpenChange={() => {}}
        config={RECORRENCIA}
        isRecurring={false}
        startDate={new Date(2026, 7, 26)}
        defaultTime="10:00"
        patientName="Diego Costa"
        duration={60}
        status="agendado"
        onApply={() => {}}
        onRemove={() => {}}
      />
    );
  }

  if (view === "serie") {
    return (
      <AppointmentSeriesDialog
        open
        onOpenChange={() => {}}
        recurrenceGroupId="55555555-5555-5555-5555-555555555555"
        appointmentDate="2026-08-26"
        action="delete"
        onDone={() => {}}
        onSingle={() => {}}
      />
    );
  }

  if (view === "agenda") {
    return <AgendaHarness />;
  }

  if (view === "editar") {
    return (
      <AppointmentModal
        isOpen
        onClose={() => {}}
        mode="edit"
        appointment={
          {
            id: "66666666-6666-6666-6666-666666666666",
            patientId: PACIENTE.id,
            patientName: "Diego Costa",
            date: new Date(2026, 7, 26),
            time: "16:00",
            duration: 60,
            type: "Fisioterapia",
            status: "agendado",
            notes: "Paciente relatou dor leve no fim da última sessão.",
            therapistId: TERAPEUTAS[0].id,
            payment_status: "paid",
            payment_amount: 180,
            payment_method: "pix",
            createdAt: new Date(2026, 7, 20),
            updatedAt: new Date(2026, 7, 20),
          } as any
        }
        patients={[PACIENTE]}
        therapists={TERAPEUTAS}
      />
    );
  }

  return (
    <AppointmentModal
      isOpen
      onClose={() => {}}
      mode="create"
      defaultDate={new Date(2026, 7, 26)}
      defaultTime="16:00"
      defaultPatientId={PACIENTE.id}
      patients={[PACIENTE]}
      therapists={TERAPEUTAS}
    />
  );
}

export default AppointmentModalHarness;

/**
 * Só a grade da agenda, vazia, para o teste medir se o horário que o clique
 * reporta é o mesmo da linha clicada. O CSS força a altura dos slots com
 * `!important` enquanto o FullCalendar roda com `expandRows`; se as duas
 * geometrias divergirem, o clique cai no horário errado.
 */
function AgendaHarness() {
  const [clicado, setClicado] = React.useState<string>("");
  return (
    <div style={{ height: "100vh", display: "flex", flexDirection: "column" }}>
      <div data-testid="slot-clicado" style={{ padding: 8, fontWeight: 700 }}>
        {clicado}
      </div>
      <div style={{ flex: 1, minHeight: 0 }}>
        <ScheduleCalendar
          appointments={[]}
          currentDate={new Date(2026, 7, 28)}
          viewType="week"
          onTimeSlotClick={(iso) => setClicado(iso)}
        />
      </div>
    </div>
  );
}
