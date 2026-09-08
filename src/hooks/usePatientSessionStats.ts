import { useQuery } from "@tanstack/react-query";
import { patientsApi, type PatientSessionStats } from "@/api/v2/patients";

/**
 * Contadores de sessao do paciente, vindos do servidor.
 *
 * Existe porque a mesma paciente aparecia com quatro numeros diferentes na
 * mesma tela: "SESSAO #24" contava a posicao entre TODOS os agendamentos
 * (faltas incluidas), "10 evolucoes" era o LIMIT 10 da query, "22 sessoes" era
 * quantas paginas o scroll infinito tinha carregado, e "Sessao 20" vinha da
 * coluna `session_number` da importacao. Contar com LIMIT nao e contar.
 *
 * Aqui a conta e uma so, feita em SQL: sessao realizada e a que teve
 * comparecimento, pelo status do agendamento.
 */
const VAZIO: PatientSessionStats = {
  sessionNumber: 1,
  completedUpTo: 0,
  evolutionsUpTo: 0,
  absencesUpTo: 0,
  totalCompleted: 0,
  totalEvolutions: 0,
};

export function usePatientSessionStats(patientId?: string, appointmentId?: string) {
  const query = useQuery({
    queryKey: ["patient-session-stats", patientId, appointmentId ?? null],
    queryFn: async () => {
      const res = await patientsApi.sessionStats(patientId!, appointmentId);
      return res.data;
    },
    enabled: !!patientId,
    staleTime: 1000 * 60,
  });

  return {
    // Enquanto carrega, devolve zeros em vez de undefined: o cabecalho nunca
    // fica com "undefinedª sessao" e nao precisa de guarda em cada uso.
    stats: query.data ?? VAZIO,
    isLoading: query.isLoading,
    isError: query.isError,
  };
}
