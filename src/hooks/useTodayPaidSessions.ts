import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { appointmentsApi } from "@/api/v2/appointments";
import { profileApi, organizationsApi } from "@/api/v2/system";
import { useAuth } from "@/hooks/useAuth";
import { getAdjustedTodayYMD, parseLocalDate } from "@/lib/date-utils";
import type { PaidSessionsReportData, PaidSessionItem } from "@/lib/export/paidSessionsPdfExport";

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  pix: "PIX",
  dinheiro: "Dinheiro",
  debito: "Cartão de Débito",
  credito: "Cartão de Crédito",
  package: "Pacote de Sessões",
  paid_package: "Pacote de Sessões",
};

export interface UseTodayPaidSessionsOptions {
  initialDate?: string;
}

export function useTodayPaidSessions(options: UseTodayPaidSessionsOptions = {}) {
  const { profile } = useAuth();
  const [selectedDate, setSelectedDate] = useState<string>(
    options.initialDate || getAdjustedTodayYMD(),
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedMethod, setSelectedMethod] = useState<string>("all");
  const [selectedTherapist, setSelectedTherapist] = useState<string>("all");

  const orgId = profile?.organization_id;

  // 1. Fetch appointments for selected date
  const appointmentsQuery = useQuery({
    queryKey: ["appointments", "paid-sessions", selectedDate, orgId],
    queryFn: async () => {
      const response = await appointmentsApi.list({
        dateFrom: selectedDate,
        dateTo: selectedDate,
        limit: 300,
      });
      return response.data || [];
    },
    enabled: !!orgId,
    staleTime: 1000 * 30, // 30s
  });

  // 2. Fetch therapists for name resolution
  const therapistsQuery = useQuery({
    queryKey: ["therapists", "list", orgId],
    queryFn: async () => {
      const res = await profileApi.listTherapists();
      return res.data || [];
    },
    enabled: !!orgId,
    staleTime: 1000 * 60 * 5, // 5 min
  });

  // 3. Fetch organization details for report header
  const orgQuery = useQuery({
    queryKey: ["organization", "details", orgId],
    queryFn: async () => {
      if (!orgId) return null;
      try {
        const res = await organizationsApi.get(orgId);
        return res.data || null;
      } catch {
        return null;
      }
    },
    enabled: !!orgId,
    staleTime: 1000 * 60 * 10,
  });

  // Map of therapistId -> Name
  const therapistMap = useMemo(() => {
    const map = new Map<string, string>();
    (therapistsQuery.data || []).forEach((t) => {
      if (t.id) map.set(t.id, t.name || t.fullName || "Fisioterapeuta");
      if (t.user_id) map.set(t.user_id, t.name || t.fullName || "Fisioterapeuta");
    });
    return map;
  }, [therapistsQuery.data]);

  // All paid sessions for the selected date
  const allPaidSessions = useMemo<PaidSessionItem[]>(() => {
    const rows = appointmentsQuery.data || [];
    const paidRows = rows.filter((row) => {
      const pStatus = (row.payment_status || row.paymentStatus || "").toLowerCase();
      const pMethod = (row.payment_method || row.paymentMethod || "").toLowerCase();
      return (
        pStatus === "paid" ||
        pStatus === "paid_package" ||
        pStatus === "partial" ||
        pMethod === "package"
      );
    });

    return paidRows.map((row) => {
      const rawMethod = (row.payment_method || row.paymentMethod || "").toLowerCase();
      const pStatus = (row.payment_status || row.paymentStatus || "").toLowerCase();
      const effectiveMethod =
        pStatus === "paid_package" || rawMethod === "package" ? "package" : rawMethod || "outros";
      const methodLabel =
        PAYMENT_METHOD_LABELS[effectiveMethod] || (effectiveMethod ? effectiveMethod.toUpperCase() : "Não informado");

      const therapistId = row.therapist_id || row.therapistId;
      const therapistName =
        (therapistId ? therapistMap.get(String(therapistId)) : null) ||
        row.therapist_name ||
        "Fisioterapeuta";

      const r = row as any;
      const amount =
        typeof row.payment_amount === "number"
          ? row.payment_amount
          : Number(row.payment_amount || r.paymentAmount) || 0;

      return {
        id: String(row.id),
        time: (row.start_time || r.startTime || "").slice(0, 5) || "--:--",
        patientName: row.patient_name || r.patientName || "Paciente sem nome",
        patientPhone: r.patient_phone || r.patientPhone || null,
        patientId: (row.patient_id || r.patientId) ? String(row.patient_id || r.patientId) : null,
        patientCpf: (r.patient_cpf || r.patientCpf) ? String(r.patient_cpf || r.patientCpf) : null,
        therapistName,
        type: String(r.type || "Fisioterapia"),
        paymentMethod: effectiveMethod,
        paymentMethodLabel: methodLabel,
        amount,
        status: String(row.status || "agendado"),
        installments: r.installments ? Number(r.installments) : 1,
      };
    }).sort((a, b) => a.time.localeCompare(b.time));
  }, [appointmentsQuery.data, therapistMap]);

  // Filtered sessions based on search, method, and therapist
  const filteredSessions = useMemo(() => {
    return allPaidSessions.filter((session) => {
      // Search text (name or phone)
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const matchesName = session.patientName.toLowerCase().includes(query);
        const matchesPhone = session.patientPhone?.toLowerCase().includes(query);
        const matchesTherapist = session.therapistName.toLowerCase().includes(query);
        if (!matchesName && !matchesPhone && !matchesTherapist) return false;
      }

      // Method filter
      if (selectedMethod !== "all") {
        if (session.paymentMethod !== selectedMethod) return false;
      }

      // Therapist filter
      if (selectedTherapist !== "all") {
        if (session.therapistName !== selectedTherapist) return false;
      }

      return true;
    });
  }, [allPaidSessions, searchQuery, selectedMethod, selectedTherapist]);

  // Aggregated summaries
  const summary = useMemo(() => {
    let totalAmount = 0;
    let totalPackages = 0;
    const methodMap = new Map<string, { label: string; count: number; totalAmount: number }>();

    allPaidSessions.forEach((s) => {
      totalAmount += s.amount;
      if (s.paymentMethod === "package") {
        totalPackages += 1;
      }

      const existing = methodMap.get(s.paymentMethod) || {
        label: s.paymentMethodLabel,
        count: 0,
        totalAmount: 0,
      };
      existing.count += 1;
      existing.totalAmount += s.amount;
      methodMap.set(s.paymentMethod, existing);
    });

    const byPaymentMethod = Array.from(methodMap.entries()).map(([method, val]) => ({
      method,
      label: val.label,
      count: val.count,
      totalAmount: val.totalAmount,
    }));

    return {
      totalSessions: allPaidSessions.length,
      totalAmount,
      totalPackages,
      byPaymentMethod,
    };
  }, [allPaidSessions]);

  // Available unique therapists in paid sessions
  const availableTherapists = useMemo(() => {
    const set = new Set<string>();
    allPaidSessions.forEach((s) => {
      if (s.therapistName) set.add(s.therapistName);
    });
    return Array.from(set);
  }, [allPaidSessions]);

  // Formatted date string (e.g. "03 de Setembro de 2026")
  const formattedDate = useMemo(() => {
    try {
      const d = parseLocalDate(selectedDate);
      return format(d, "dd 'de' MMMM 'de' yyyy", { locale: ptBR });
    } catch {
      return selectedDate;
    }
  }, [selectedDate]);

  // Full report data structure for PDF and print views
  const reportData = useMemo<PaidSessionsReportData>(() => {
    const orgData = orgQuery.data;
    const clinicSettings = (orgData?.settings as Record<string, any>) || {};

    return {
      date: selectedDate,
      formattedDate,
      clinic: {
        name: orgData?.name || profile?.clinic_name || "FisioFlow — Clínica de Fisioterapia",
        address: clinicSettings.address || clinicSettings.endereco || "",
        phone: clinicSettings.phone || clinicSettings.telefone || profile?.phone || "",
        cnpj: clinicSettings.cnpj || "",
        email: clinicSettings.email || profile?.email || "",
      },
      summary,
      sessions: filteredSessions,
    };
  }, [selectedDate, formattedDate, orgQuery.data, profile, summary, filteredSessions]);

  return {
    selectedDate,
    setSelectedDate,
    searchQuery,
    setSearchQuery,
    selectedMethod,
    setSelectedMethod,
    selectedTherapist,
    setSelectedTherapist,
    availableTherapists,
    allPaidSessions,
    filteredSessions,
    summary,
    formattedDate,
    reportData,
    isLoading: appointmentsQuery.isLoading || therapistsQuery.isLoading,
    isRefetching: appointmentsQuery.isRefetching,
    refetch: appointmentsQuery.refetch,
  };
}
