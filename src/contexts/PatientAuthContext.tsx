import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { patientPortalApi, type PortalProfile } from "@/api/v2/patientPortal";

export interface PatientAuthUser {
  id: string;
  patientId: string;
  phone: string;
  role: string;
}

interface PatientAuthContextType {
  user: PatientAuthUser | null;
  profile: PortalProfile | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  requestOtp: (phone: string) => Promise<{ message: string; dev_otp?: string }>;
  verifyOtp: (phone: string, code: string) => Promise<void>;
  signOut: () => void;
  refreshProfile: () => Promise<void>;
}

const PatientAuthContext = createContext<PatientAuthContextType | undefined>(undefined);

const PATIENT_TOKEN_KEY = "fisioflow_patient_token";
const PATIENT_USER_KEY = "fisioflow_patient_user";

export const PatientAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<PatientAuthUser | null>(() => {
    if (typeof localStorage === "undefined") return null;
    const stored = localStorage.getItem(PATIENT_USER_KEY);
    if (!stored) return null;
    try {
      return JSON.parse(stored) as PatientAuthUser;
    } catch {
      return null;
    }
  });

  const [profile, setProfile] = useState<PortalProfile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const fetchProfile = useCallback(async () => {
    const token = typeof localStorage !== "undefined" ? localStorage.getItem(PATIENT_TOKEN_KEY) : null;
    if (!token) {
      setIsLoading(false);
      return;
    }

    try {
      const data = await patientPortalApi.getProfile();
      setProfile(data);
    } catch (error) {
      console.warn("[PatientAuth] Erro ao carregar perfil do paciente:", error);
      // Se 401 ou token inválido, desloga
      if (typeof localStorage !== "undefined") {
        localStorage.removeItem(PATIENT_TOKEN_KEY);
        localStorage.removeItem(PATIENT_USER_KEY);
      }
      setUser(null);
      setProfile(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const requestOtp = async (phone: string) => {
    const cleanPhone = phone.replace(/\D/g, "");
    return patientPortalApi.requestOtp(cleanPhone);
  };

  const verifyOtp = async (phone: string, code: string) => {
    const cleanPhone = phone.replace(/\D/g, "");
    const cleanCode = code.replace(/\D/g, "");
    const res = await patientPortalApi.verifyOtp(cleanPhone, cleanCode);

    if (res.token) {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(PATIENT_TOKEN_KEY, res.token);
      }

      const patientUser: PatientAuthUser = {
        id: res.token, // payload or sub
        patientId: res.patientId,
        phone: res.phone || cleanPhone,
        role: res.role || "patient",
      };

      if (typeof localStorage !== "undefined") {
        localStorage.setItem(PATIENT_USER_KEY, JSON.stringify(patientUser));
      }

      setUser(patientUser);
      await fetchProfile();
    }
  };

  const signOut = useCallback(() => {
    if (typeof localStorage !== "undefined") {
      localStorage.removeItem(PATIENT_TOKEN_KEY);
      localStorage.removeItem(PATIENT_USER_KEY);
    }
    setUser(null);
    setProfile(null);
    if (typeof window !== "undefined") {
      window.location.href = "/portal/login";
    }
  }, []);

  return (
    <PatientAuthContext.Provider
      value={{
        user,
        profile,
        isAuthenticated: !!user && !!localStorage.getItem(PATIENT_TOKEN_KEY),
        isLoading,
        requestOtp,
        verifyOtp,
        signOut,
        refreshProfile: fetchProfile,
      }}
    >
      {children}
    </PatientAuthContext.Provider>
  );
};

export function usePatientAuth(): PatientAuthContextType {
  const context = useContext(PatientAuthContext);
  if (!context) {
    throw new Error("usePatientAuth deve ser usado dentro de um PatientAuthProvider");
  }
  return context;
}
