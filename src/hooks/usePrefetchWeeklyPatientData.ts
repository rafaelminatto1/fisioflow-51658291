/**
 * usePrefetchWeeklyPatientData — pré-carrega dados clínicos e evoluções dos pacientes
 * com agendamentos na semana anterior, semana atual e semana posterior (janela de 3 semanas).
 *
 * Roda quando online + sob demanda (callback). Não bloqueia UI.
 *
 * Dados pré-carregados por paciente e por sessão:
 *  - Lista de evoluções recentes (evolutionKeys.list / sessionsApi.list)
 *  - Dados cadastrais do paciente (["patient", patientId])
 *  - Dados do agendamento (["appointment", appointmentId]) para abertura da tela de evolução
 *  - Cirurgias, retornos médicos, patologias (perfil clínico)
 *
 * Os dados vão para o QueryClient — que persiste em IDB (7 dias) via PersistQueryClientProvider —
 * garantindo que a página de evolução/prontuário funcione 100% OFFLINE mesmo se nunca foi aberta antes.
 */
import { useCallback } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { appointmentsApi } from "@/api/v2/appointments";
import { patientsApi } from "@/api/v2/patients";
import { sessionsApi } from "@/api/v2/clinical";
import { evolutionKeys } from "@/hooks/soap/types";
import { fisioLogger as logger } from "@/lib/errors/logger";
import { parseLocalDate, toLocalYMD, subDays, addDays } from "@/lib/date-utils";

/** Limite de pacientes processados por execução (controle de custo/memória) */
const MAX_PATIENTS = 120;
/** Concorrência por lote para não saturar a rede */
const BATCH_SIZE = 6;
/** Cooldown entre execuções — evita pre-fetch repetido em reconnects rápidos */
const COOLDOWN_MS = 3 * 60 * 1000; // 3 minutos

let lastRunAt = 0;
let runningPromise: Promise<{ skipped: boolean; patientCount: number; error?: unknown }> | null =
  null;

/**
 * Executa a pré-carga autônoma das 3 semanas (anterior, atual, posterior)
 */
export async function prefetch3WeeksClinicalData(
  queryClient: QueryClient,
): Promise<{ skipped: boolean; patientCount: number; error?: unknown }> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return { skipped: true, patientCount: 0 };
  }

  if (runningPromise) return runningPromise;

  if (Date.now() - lastRunAt < COOLDOWN_MS) {
    return { skipped: true, patientCount: 0 };
  }

  runningPromise = (async () => {
    try {
      // 1) Janela de 3 semanas: semana passada (-10 dias) até a próxima semana (+14 dias)
      const now = new Date();
      now.setHours(0, 0, 0, 0);

      // Início da semana anterior (segunda-feira da semana passada)
      const currentDay = now.getDay();
      const diffToMonday = now.getDate() - currentDay + (currentDay === 0 ? -6 : 1);
      const startCurrentWeek = new Date(now);
      startCurrentWeek.setDate(diffToMonday);

      const startPreviousWeek = subDays(startCurrentWeek, 7);
      const endNextWeek = addDays(startCurrentWeek, 13); // Domingo da próxima semana

      const dateFrom = toLocalYMD(startPreviousWeek);
      const dateTo = toLocalYMD(endNextWeek);

      const res = await appointmentsApi.list({
        dateFrom,
        dateTo,
        limit: 1000,
      });
      const appointments = res?.data ?? [];

      // 2) Lista de agendamentos e pacientes únicos das 3 semanas
      const patientIds = Array.from(
        new Set(
          appointments
            .map((a) => (a as { patient_id?: string; patientId?: string }).patient_id || (a as any).patientId)
            .filter((v): v is string => typeof v === "string" && v.length > 0),
        ),
      ).slice(0, MAX_PATIENTS);

      if (patientIds.length === 0) {
        return { skipped: false, patientCount: 0 };
      }

      // Pré-carrega cada agendamento individual para abrir a tela /patient-evolution/:id offline
      for (const appt of appointments.slice(0, 100)) {
        const apptId = (appt as { id?: string }).id;
        if (apptId) {
          void queryClient.prefetchQuery({
            queryKey: ["appointment", apptId],
            queryFn: async () => {
              const r = await appointmentsApi.get(apptId);
              return r?.data;
            },
            staleTime: 1000 * 60 * 15,
            gcTime: 1000 * 60 * 60 * 24 * 7,
          });
        }
      }

      // 3) Pré-carrega em lotes os prontuários e evoluções de cada paciente das 3 semanas
      const prefetchForPatient = async (patientId: string) => {
        await Promise.allSettled([
          // Últimas 10 evoluções (alimenta linha do tempo e histórico offline)
          queryClient.prefetchQuery({
            queryKey: evolutionKeys.list(patientId, { limit: 10 }),
            queryFn: async () => {
              const r = await sessionsApi.list({ patientId, limit: 10 });
              return r?.data ?? [];
            },
            staleTime: 1000 * 60 * 10,
            gcTime: 1000 * 60 * 60 * 24 * 7,
          }),
          // Dados completos do paciente
          queryClient.prefetchQuery({
            queryKey: ["patient", patientId],
            queryFn: async () => {
              const r = await patientsApi.get(patientId);
              return r?.data;
            },
            staleTime: 1000 * 60 * 30,
            gcTime: 1000 * 60 * 60 * 24 * 7,
          }),
          // Cirurgias
          queryClient.prefetchQuery({
            queryKey: ["patient-surgeries", patientId],
            queryFn: async () => {
              const r = await patientsApi.surgeries(patientId);
              return r?.data ?? [];
            },
            staleTime: 1000 * 60 * 30,
            gcTime: 1000 * 60 * 60 * 24 * 7,
          }),
          // Retornos médicos
          queryClient.prefetchQuery({
            queryKey: ["patient-medical-returns", patientId],
            queryFn: async () => {
              const r = await patientsApi.medicalReturns(patientId);
              return r?.data ?? [];
            },
            staleTime: 1000 * 60 * 30,
            gcTime: 1000 * 60 * 60 * 24 * 7,
          }),
          // Patologias
          queryClient.prefetchQuery({
            queryKey: ["patient-pathologies", patientId],
            queryFn: async () => {
              const r = await patientsApi.pathologies(patientId);
              return r?.data ?? [];
            },
            staleTime: 1000 * 60 * 30,
            gcTime: 1000 * 60 * 60 * 24 * 7,
          }),
        ]);
      };

      for (let i = 0; i < patientIds.length; i += BATCH_SIZE) {
        const batch = patientIds.slice(i, i + BATCH_SIZE);
        await Promise.all(batch.map(prefetchForPatient));
      }

      logger.info(
        `[PrefetchWeekly] Pré-carregadas ${patientIds.length} fichas e evoluções (semana anterior, atual e posterior) para uso offline`,
        { patientCount: patientIds.length, dateFrom, dateTo },
        "usePrefetchWeeklyPatientData",
      );

      return { skipped: false, patientCount: patientIds.length };
    } catch (error) {
      logger.warn(
        "[PrefetchWeekly] Falha no prefetch de dados clínicos das 3 semanas",
        { error: (error as Error).message },
        "usePrefetchWeeklyPatientData",
      );
      return { skipped: false, patientCount: 0, error };
    } finally {
      lastRunAt = Date.now();
      runningPromise = null;
    }
  })();

  return runningPromise;
}

export function usePrefetchWeeklyPatientData() {
  const queryClient = useQueryClient();

  const prefetchNow = useCallback(async () => {
    return prefetch3WeeksClinicalData(queryClient);
  }, [queryClient]);

  return { prefetchNow };
}
