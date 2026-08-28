import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { patientsApi } from "@/api/v2";
import { useAuth } from "@/contexts/AuthContext";
import { useOrganizations } from "./useOrganizations";

const STORAGE_KEY = "fisioflow:setup-wizard-dismissed";

/** Margem entre a criacao da org e a do perfil para considerar que foi a mesma pessoa. */
const FOUNDER_WINDOW_MS = 10 * 60_000;

export function useClinicSetupWizard() {
  const { currentOrganization, isCurrentOrgLoading } = useOrganizations();
  const { profile } = useAuth();
  const [open, setOpen] = useState(false);

  const dismissed = typeof window !== "undefined" && localStorage.getItem(STORAGE_KEY) === "true";

  const orgCreatedAt = currentOrganization?.created_at
    ? new Date(currentOrganization.created_at).getTime()
    : null;
  const profileCreatedAt = profile?.created_at ? new Date(profile.created_at).getTime() : null;

  // Quem entrou por convite tem perfil criado depois da org — o wizard configura
  // a clinica inteira e so faz sentido para quem a criou.
  const isFounder =
    orgCreatedAt !== null &&
    profileCreatedAt !== null &&
    profileCreatedAt - orgCreatedAt < FOUNDER_WINDOW_MS;

  const onboardingDone = Boolean(
    (currentOrganization?.settings as Record<string, unknown> | undefined)?.onboarding_completed_at,
  );

  const eligible = !dismissed && !onboardingDone && isFounder;

  const { data: patients, isLoading: patientsLoading } = useQuery({
    queryKey: ["patients", "setup-check"],
    queryFn: () => patientsApi.list({ limit: 1 }),
    enabled: eligible && !isCurrentOrgLoading && !!currentOrganization,
    staleTime: 60_000,
  });

  useEffect(() => {
    if (!eligible || isCurrentOrgLoading || patientsLoading) return;
    if (!currentOrganization || orgCreatedAt === null) return;

    const patientCount = (patients as any)?.data?.length ?? 0;

    // Dispara para orgs criadas nas ultimas 72h que ainda nao tem pacientes
    const ageHours = (Date.now() - orgCreatedAt) / 3_600_000;

    if (patientCount === 0 && ageHours < 72) {
      setOpen(true);
    }
  }, [
    currentOrganization,
    orgCreatedAt,
    isCurrentOrgLoading,
    patients,
    patientsLoading,
    eligible,
  ]);

  const dismiss = () => {
    localStorage.setItem(STORAGE_KEY, "true");
    setOpen(false);
  };

  return { open, dismiss };
}
