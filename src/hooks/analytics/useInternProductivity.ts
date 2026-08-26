/**
 * Produtividade e carga horária de estágio (`GET /api/analytics/interns`).
 *
 * Relatório interno de gestão. O estagiário aparece aqui e em nenhum documento
 * entregue a paciente ou médico — nesses, quem consta é o fisioterapeuta
 * responsável, que é quem tem inscrição no conselho.
 */

import { useQuery } from "@tanstack/react-query";
import { request } from "@/api/v2/base";

export interface InternProductivity {
  internId: string;
  internName: string;
  isActive: boolean;
  sessions: number;
  patients: number;
  hours: number;
  firstSession: string | null;
  lastSession: string | null;
}

export interface InternProductivityResponse {
  data: InternProductivity[];
  totals: { sessions: number; hours: number; interns: number };
}

export function useInternProductivity(range?: { from?: string; to?: string }) {
  const qs = new URLSearchParams(
    Object.entries({ from: range?.from, to: range?.to }).filter(([, v]) => v) as [string, string][],
  ).toString();

  return useQuery({
    queryKey: ["analytics", "interns", range?.from ?? null, range?.to ?? null],
    queryFn: () =>
      request<InternProductivityResponse>(`/api/analytics/interns${qs ? `?${qs}` : ""}`),
    staleTime: 1000 * 60 * 5,
  });
}
