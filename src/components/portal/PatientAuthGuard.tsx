import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { usePatientAuth } from "@/contexts/PatientAuthContext";
import { Activity } from "lucide-react";

export const PatientAuthGuard: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, isLoading } = usePatientAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#F9F9F7]">
        <div className="text-center space-y-3">
          <Activity className="h-10 w-10 text-[#005F73] animate-pulse mx-auto" />
          <p className="text-sm font-medium text-slate-600">Acessando seu portal...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/portal/login" state={{ from: location }} replace />;
  }

  return <>{children}</>;
};
