import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { patientsApi } from '@/api/v2/patients';

export interface PatientPathologyItem {
  id: string;
  name: string;
  status: string;
  severity?: string;
  is_primary?: boolean;
}

export const patientPathologyKeys = {
  list: (patientId: string) => ['patient-pathologies', patientId] as const,
};

export function usePatientPathologies(patientId: string | undefined) {
  return useQuery({
    queryKey: patientPathologyKeys.list(patientId ?? ''),
    queryFn: async (): Promise<PatientPathologyItem[]> => {
      if (!patientId) return [];
      const response = await patientsApi.pathologies(patientId);
      return response.data ?? [];
    },
    enabled: Boolean(patientId),
    staleTime: 1000 * 60,
  });
}

/**
 * Marca qual patologia o paciente está tratando agora.
 *
 * Só envia `is_primary: true` na escolhida — quem desmarca a anterior é o
 * trigger da migração 0200, na mesma transação. Fazer as duas chamadas daqui
 * abriria uma janela com zero ou duas primárias se a segunda falhasse.
 */
export function useSetPrimaryPathology(patientId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (pathologyId: string) => {
      if (!patientId) throw new Error('Paciente não informado');
      await patientsApi.updatePathology(patientId, pathologyId, { is_primary: true });
    },
    onSuccess: () => {
      if (!patientId) return;
      queryClient.invalidateQueries({ queryKey: patientPathologyKeys.list(patientId) });
      // A listagem deriva a coluna "Protocolo ativo" da patologia primária.
      queryClient.invalidateQueries({ queryKey: ['patients'] });
    },
  });
}
