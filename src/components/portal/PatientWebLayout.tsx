import React from "react";
import { Link, useLocation } from "react-router-dom";
import { usePatientAuth } from "@/contexts/PatientAuthContext";
import {
  Home,
  Calendar,
  Dumbbell,
  FileText,
  CreditCard,
  FolderOpen,
  LogOut,
  Sparkles,
  MessageCircle,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface PatientWebLayoutProps {
  children: React.ReactNode;
}

export const PatientWebLayout: React.FC<PatientWebLayoutProps> = ({ children }) => {
  const { user, profile, signOut } = usePatientAuth();
  const location = useLocation();

  const navItems = [
    { label: "Início", path: "/portal", icon: Home },
    { label: "Agenda", path: "/portal/appointments", icon: Calendar },
    { label: "Exercícios", path: "/portal/exercises", icon: Dumbbell },
    { label: "Prontuário", path: "/portal/progress", icon: FileText },
    { label: "Financeiro", path: "/portal/financial", icon: CreditCard },
    { label: "Documentos", path: "/portal/documents", icon: FolderOpen },
  ];

  const patientName = profile?.name || profile?.full_name || "Paciente";
  const initials = patientName
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const handleWhatsAppSupport = () => {
    const clinicPhone = "5511999999999"; // Configuração padrão MoocaFisio
    const message = encodeURIComponent(
      `Olá, sou ${patientName} e estou acessando o Portal do Paciente FisioFlow. Preciso de suporte com meu tratamento.`,
    );
    window.open(`https://wa.me/${clinicPhone}?text=${message}`, "_blank");
  };

  return (
    <div className="min-h-screen bg-[#F9F9F7] text-slate-900 flex flex-col font-sans">
      {/* Header Desktop / Tablet */}
      <header className="sticky top-0 z-40 bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          {/* Logo & Marca */}
          <Link to="/portal" className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-[#005F73] flex items-center justify-center text-white font-bold text-lg shadow-sm">
              F
            </div>
            <div>
              <span className="font-bold text-lg tracking-tight text-slate-900">MoocaFisio</span>
              <span className="text-xs ml-1.5 px-1.5 py-0.5 rounded bg-teal-50 text-[#005F73] font-medium border border-teal-100 hidden sm:inline-block">
                Portal do Paciente
              </span>
            </div>
          </Link>

          {/* Navegação Desktop */}
          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.path === "/portal"
                  ? location.pathname === "/portal"
                  : location.pathname.startsWith(item.path);

              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={cn(
                    "flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors",
                    isActive
                      ? "bg-[#005F73]/10 text-[#005F73] font-semibold"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-100",
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Usuário e Logout */}
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex flex-col text-right">
              <span className="text-sm font-semibold text-slate-800 leading-tight">
                {patientName.split(" ")[0]}
              </span>
              <span className="text-xs text-slate-500">Paciente</span>
            </div>

            <Avatar className="h-9 w-9 border-2 border-slate-200">
              <AvatarImage src={profile?.avatar_url || ""} />
              <AvatarFallback className="bg-teal-700 text-white font-semibold text-xs">
                {initials}
              </AvatarFallback>
            </Avatar>

            <Button
              variant="ghost"
              size="icon"
              onClick={signOut}
              title="Sair do portal"
              className="text-slate-500 hover:text-red-600 hover:bg-red-50 ml-1"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      {/* Conteúdo Principal */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 pb-24 md:pb-8">
        {children}
      </main>

      {/* Botão Flutuante de Suporte WhatsApp */}
      <button
        onClick={handleWhatsAppSupport}
        title="Falar com a clínica no WhatsApp"
        className="fixed bottom-20 md:bottom-6 right-4 z-40 h-12 w-12 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center shadow-lg transition-transform hover:scale-105 active:scale-95"
      >
        <MessageCircle className="h-6 w-6" />
      </button>

      {/* Barra de Navegação Inferior (Mobile < 768px) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-slate-200 shadow-lg px-2 py-1.5 flex items-center justify-around safe-area-bottom">
        {navItems.slice(0, 5).map((item) => {
          const Icon = item.icon;
          const isActive =
            item.path === "/portal"
              ? location.pathname === "/portal"
              : location.pathname.startsWith(item.path);

          return (
            <Link
              key={item.path}
              to={item.path}
              className={cn(
                "flex flex-col items-center justify-center py-1 px-2 rounded-md min-w-[56px] transition-colors",
                isActive ? "text-[#005F73]" : "text-slate-500 hover:text-slate-700",
              )}
            >
              <Icon className={cn("h-5 w-5", isActive && "stroke-[2.5px]")} />
              <span className={cn("text-[11px] mt-0.5", isActive ? "font-bold" : "font-normal")}>
                {item.label}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
};
