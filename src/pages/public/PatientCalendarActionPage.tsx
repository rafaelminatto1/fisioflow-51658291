import { useEffect, useRef, useState } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { useParams } from "react-router-dom";
import {
  AppointmentSummary,
  type CalendarActionView,
} from "@/components/patient-calendar/AppointmentSummary";
import { CalendarActionButtons } from "@/components/patient-calendar/CalendarActionButtons";
import { AutomaticCalendarSheet } from "@/components/patient-calendar/AutomaticCalendarSheet";
import { getWorkersApiUrl } from "@/lib/api/config";

type PageState =
  | { status: "loading" }
  | { status: "ready"; appointment: CalendarActionView }
  | { status: "expired" | "revoked" | "error" };

class CalendarActionError extends Error {
  constructor(readonly reason: "expired" | "revoked" | "error") {
    super(reason);
  }
}

async function loadCalendarAction(token: string): Promise<CalendarActionView> {
  const response = await fetch(
    `${getWorkersApiUrl()}/api/public/calendar/action/${encodeURIComponent(token)}`,
    { headers: { Accept: "application/json" } },
  );
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: unknown } | null;
    const errorCode = typeof body?.error === "string" ? body.error.toLowerCase() : "";
    if (response.status === 410 && errorCode.includes("revok")) {
      throw new CalendarActionError("revoked");
    }
    if (response.status === 410 && errorCode.includes("expir")) {
      throw new CalendarActionError("expired");
    }
    throw new CalendarActionError("error");
  }
  return response.json() as Promise<CalendarActionView>;
}

export default function PatientCalendarActionPage() {
  const { token } = useParams<{ token: string }>();
  const [state, setState] = useState<PageState>({ status: "loading" });
  const [automaticOpen, setAutomaticOpen] = useState(false);
  const titleRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!token) {
      setState({ status: "error" });
      return;
    }

    let active = true;
    loadCalendarAction(token)
      .then((appointment) => {
        if (active) setState({ status: "ready", appointment });
      })
      .catch((error: unknown) => {
        if (!active) return;
        setState({
          status: error instanceof CalendarActionError ? error.reason : "error",
        });
      });
    return () => {
      active = false;
    };
  }, [token]);

  useEffect(() => {
    if (state.status !== "loading") {
      titleRef.current?.querySelector<HTMLElement>("h1")?.focus();
    }
  }, [state.status]);

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-8 text-slate-950 sm:py-14">
      <div
        ref={titleRef}
        className="mx-auto w-full max-w-xl rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9"
      >
        {state.status === "loading" && (
          <div role="status" className="flex min-h-48 items-center justify-center gap-3 text-slate-700">
            <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin" />
            <span>Carregando sessão…</span>
          </div>
        )}
        {state.status === "ready" && token && (
          <div>
            <AppointmentSummary appointment={state.appointment} />
            <CalendarActionButtons
              appointment={state.appointment}
              token={token}
              onAutomatic={() => setAutomaticOpen(true)}
            />
            <AutomaticCalendarSheet open={automaticOpen} onOpenChange={setAutomaticOpen} />
            <p className="mt-1 text-center text-sm text-slate-600">
              Você controla essa integração e pode desativá-la quando quiser.
            </p>
          </div>
        )}
        {state.status === "expired" && (
          <section className="py-10 text-center" aria-labelledby="calendar-expired-title">
            <AlertCircle aria-hidden="true" className="mx-auto h-12 w-12 text-amber-700" />
            <h1 id="calendar-expired-title" className="mt-4 text-2xl font-bold">
              Este link expirou
            </h1>
            <p className="mt-2 text-slate-700">
              Peça à clínica um novo link para adicionar a sessão ao calendário.
            </p>
          </section>
        )}
        {state.status === "revoked" && (
          <section className="py-10 text-center" aria-labelledby="calendar-revoked-title">
            <AlertCircle aria-hidden="true" className="mx-auto h-12 w-12 text-amber-700" />
            <h1 id="calendar-revoked-title" className="mt-4 text-2xl font-bold">
              Este link foi desativado
            </h1>
            <p className="mt-2 text-slate-700">
              Para sua segurança, solicite um novo link à clínica.
            </p>
          </section>
        )}
        {state.status === "error" && (
          <section className="py-10 text-center" aria-labelledby="calendar-error-title">
            <AlertCircle aria-hidden="true" className="mx-auto h-12 w-12 text-rose-700" />
            <h1 id="calendar-error-title" className="mt-4 text-2xl font-bold">
              Não foi possível abrir este link
            </h1>
            <p className="mt-2 text-slate-700">Tente novamente mais tarde.</p>
          </section>
        )}
      </div>
    </main>
  );
}
