/**
 * Perfis da clínica que ainda não têm conta de autenticação.
 *
 * São os que um convite pode reivindicar: ligar a conta nova a um perfil que já
 * carrega histórico, em vez de criar outro vazio. Ver migration 0195.
 */

import { useQuery } from "@tanstack/react-query";
import { profileApi } from "@/api/v2";

export interface UnlinkedProfile {
  id: string;
  name: string;
  email: string | null;
  role: string | null;
  isActive: boolean;
  hasPendingInvite: boolean;
}

export const UNLINKED_PROFILES_QUERY_KEY = ["profiles", "unlinked"] as const;

export function useUnlinkedProfiles(enabled = true) {
  const { data = [], isLoading } = useQuery({
    queryKey: UNLINKED_PROFILES_QUERY_KEY,
    queryFn: async () => {
      const res = await profileApi.listUnlinked();
      return (res?.data ?? []) as UnlinkedProfile[];
    },
    enabled,
    staleTime: 1000 * 60,
  });
  return { profiles: data, isLoading };
}
