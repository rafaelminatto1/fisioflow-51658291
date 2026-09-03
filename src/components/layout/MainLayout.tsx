/**
 * MainLayout - Migrated to Neon/Cloudflare
 */

import type React from "react";
import { ChevronDown, LogOut, User, AlertTriangle, CalendarPlus } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import { SkipLinks } from "@/components/accessibility/SkipLinks";
import { ComplianceBanner } from "@/components/communications/ComplianceBanner";
import { GlobalSearch } from "@/components/eventos/GlobalSearch";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PageBreadcrumbs } from "@/components/ui/page-breadcrumbs";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "@/hooks/use-toast";
import { useUserProfile } from "@/hooks/useUserProfile";
import { usePatientReengagement } from "@/hooks/usePatientReengagement";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { cn } from "@/lib/utils";
import { BottomNavigation } from "./BottomNavigation";
import { MobileHeader } from "./MobileHeader";
import { Sidebar } from "./Sidebar";
import { ThemeControls } from "@/components/ui/theme";


interface MainLayoutProps {
  children: React.ReactNode;
  showBreadcrumbs?: boolean;
  customBreadcrumbLabels?: Record<string, string>;
  fullWidth?: boolean;
  maxWidth?: "sm" | "md" | "lg" | "xl" | "2xl" | "7xl" | "full";
  noPadding?: boolean;
  compactPadding?: boolean;
  customHeader?: React.ReactNode;
  hideDefaultHeader?: boolean;
  /** Fixa a altura na viewport (sem scroll de página) — o scroll fica nas áreas
   * internas com overflow-y-auto. Usado por telas estilo WhatsApp Web (CRM). */
  fillViewport?: boolean;
}

export const MainLayout: React.FC<MainLayoutProps> = ({
  children,
  showBreadcrumbs = true,
  customBreadcrumbLabels,
  fullWidth = false,
  maxWidth,
  noPadding = false,
  compactPadding = false,
  customHeader,
  hideDefaultHeader = false,
  fillViewport = false,
}) => {
  const { profile, loading, getDisplayName, getInitials } = useUserProfile();
  const { totalToReengage } = usePatientReengagement();
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isOffline, setIsOffline] = useState(!window.navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  const handleLogout = async () => {
    try {
      await signOut();
      toast({
        title: "Sessão encerrada",
        description: "Você foi desconectado com sucesso.",
      });
      navigate("/auth");
    } catch {
      toast({
        title: "Erro ao sair",
        description: "Não foi possível encerrar a sessão.",
        variant: "destructive",
      });
    }
  };

  const handleOpenSchedule = () => {
    if (location.pathname === "/agenda") {
      window.dispatchEvent(new CustomEvent("open-new-appointment"));
    } else {
      navigate("/agenda?new=true");
    }
  };

  const displayName = getDisplayName();
  const initials = getInitials();

  return (
    <div
      className={cn(
        "flex flex-col w-full bg-slate-50 dark:bg-slate-950",
        fillViewport ? "h-screen overflow-hidden" : "min-h-screen",
      )}
      data-testid="main-layout"
    >
      <ComplianceBanner />
      <div className={cn("flex flex-1 w-full relative", fillViewport && "min-h-0")}>
        {/* Skip Links for Accessibility */}
        <SkipLinks />

        {/* Sidebar - Hidden on mobile */}
        <Sidebar />

        <div
          className={cn(
            "flex-1 flex flex-col min-w-0 relative",
            fillViewport ? "min-h-0 overflow-hidden" : "min-h-screen overflow-visible",
          )}
        >
          {/* Header Mobile */}
          <MobileHeader />

          {/* Header Desktop */}
          {customHeader
            ? customHeader
            : !hideDefaultHeader && (
                <header
                  className="hidden md:flex h-12 bg-card border-b border-border/80 items-center justify-between px-3 sm:px-4 md:px-6 z-40 transition-colors gap-2"
                  data-testid="main-header"
                >
                  <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 lg:flex-initial">
                    <div className="hidden xl:flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 shrink-0">
                      <span className="relative flex h-1.5 w-1.5">
                        <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500"></span>
                      </span>
                      <span className="text-[9px] font-bold uppercase tracking-wider">
                        Online
                      </span>
                    </div>

                    <div className="hidden xl:block h-3.5 w-px bg-border/60 shrink-0" />

                    {showBreadcrumbs && (
                      <div className="animate-fade-in flex items-center min-w-0 max-w-[150px] sm:max-w-xs md:max-w-sm lg:max-w-md truncate">
                        <PageBreadcrumbs customLabels={customBreadcrumbLabels} className="mb-0 truncate" />
                      </div>
                    )}

                    {totalToReengage > 0 && (
                      <div className="flex items-center shrink-0">
                        <div className="h-3.5 w-px bg-border/60 mr-2 sm:mr-3" />
                        <Link
                          to="/marketing/dashboard"
                          className="flex items-center gap-1.5 px-2 sm:px-2.5 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/20 hover:bg-amber-500/20 transition-colors animate-fade-in"
                          title="Ir para dashboard de marketing"
                        >
                          <AlertTriangle className="h-3 w-3 text-amber-500 shrink-0" />
                          <span className="text-[9px] font-bold text-amber-600 dark:text-amber-500 uppercase tracking-wider">
                            {totalToReengage} <span className="hidden xl:inline">pacientes sem retorno</span><span className="xl:hidden">sem retorno</span>
                          </span>
                        </Link>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
                    <Button
                      onClick={handleOpenSchedule}
                      size="sm"
                      className="h-8 px-2.5 sm:px-3 gap-1.5 bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs rounded-lg shadow-xs transition-all active:scale-95 cursor-pointer shrink-0"
                      title="Agendar atendimento"
                      data-testid="header-agendar-btn"
                    >
                      <CalendarPlus className="w-3.5 h-3.5 shrink-0" />
                      <span className="hidden xl:inline">Agendar</span>
                    </Button>

                    <div className="relative shrink-0">
                      <GlobalSearch />
                    </div>

                    <div className="h-4 w-px bg-border/60 mx-0.5 shrink-0" />

                    <div className="flex items-center gap-1 shrink-0">
                      <NotificationBell />
                      <ThemeControls />
                    </div>

                    {/* Offline Badge */}
                    {isOffline && (
                      <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-red-500/10 dark:bg-red-500/20 border border-red-500/30 animate-pulse transition-all shrink-0">
                        <div className="h-1.5 w-1.5 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]" />
                        <span className="text-[9px] text-red-600 dark:text-red-400 font-black uppercase tracking-widest">
                          Modo Offline
                        </span>
                      </div>
                    )}

                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          className="flex items-center gap-1.5 sm:gap-2 h-8 pl-1 pr-1.5 sm:pr-2.5 hover:bg-muted transition-all rounded-full border border-border/60 group cursor-pointer shrink-0"
                          data-testid="user-menu"
                        >
                          {loading ? (
                            <Skeleton className="w-6 h-6 rounded-full" />
                          ) : (
                            <div className="relative">
                              <Avatar className="w-6 h-6 ring-1 ring-border">
                                <AvatarImage src={profile?.avatar_url || ""} />
                                <AvatarFallback className="bg-primary text-primary-foreground font-bold text-[10px]">
                                  {initials}
                                </AvatarFallback>
                              </Avatar>
                              <span className="absolute bottom-0 right-0 w-1.5 h-1.5 bg-emerald-500 border border-card rounded-full"></span>
                            </div>
                          )}
                          <div className="hidden md:flex flex-col items-start text-left">
                            <span className="text-[11px] font-bold text-foreground leading-none">
                              {loading ? "..." : displayName}
                            </span>
                            <span className="text-[8px] text-muted-foreground font-black uppercase tracking-wider mt-0.5">
                              {profile?.role === "estagiario"
                                ? "Estagiário"
                                : profile?.role === "fisioterapeuta"
                                  ? "Fisioterapeuta"
                                  : profile?.role === "admin"
                                    ? "Admin"
                                    : profile?.role || "Usuário"}
                            </span>
                          </div>
                          <ChevronDown className="w-3 h-3 text-muted-foreground group-hover:text-foreground transition-colors ml-0.5" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent
                        align="end"
                        className="w-56 p-1.5 bg-popover border border-border shadow-lg rounded-2xl animate-scale-in"
                      >
                        <DropdownMenuLabel className="px-3 py-1.5 text-[10px] font-black text-muted-foreground uppercase tracking-widest">
                          Sessão Ativa
                        </DropdownMenuLabel>
                        <DropdownMenuSeparator className="my-1" />
                        <DropdownMenuItem
                          asChild
                          className="rounded-xl px-3 py-2 text-xs font-semibold hover:bg-accent hover:text-accent-foreground cursor-pointer transition-colors"
                        >
                          <Link to="/profile" className="flex items-center w-full">
                            <User className="w-4 h-4 mr-2.5 text-muted-foreground" />
                            <span>Meu Perfil</span>
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuSeparator className="my-1" />
                        <DropdownMenuItem
                          onClick={handleLogout}
                          data-testid="user-menu-logout"
                          className="rounded-xl px-3 py-2 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer transition-colors"
                        >
                          <LogOut className="w-4 h-4 mr-2.5" />
                          <span>Encerrar Sessão</span>
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </header>
              )}

          {/* Main Content */}
          <main
            id="main-content"
            role="main"
            tabIndex={-1}
            aria-label="Conteúdo principal"
            className={cn(
              "flex-1 relative z-10 flex flex-col min-h-0",
              noPadding
                ? "pt-[48px] md:pt-0 pb-24 md:pb-0"
                : compactPadding
                  ? "p-2 sm:p-3 md:p-4 pt-[48px] md:pt-2 pb-20 md:pb-4"
                  : "p-3 sm:p-4 md:p-6 pt-[48px] md:pt-3 pb-20 md:pb-6",
            )}
          >
            <div
              className={cn(
                "mx-auto transition-all duration-300 w-full flex-1 flex flex-col min-h-0",
                fullWidth && "px-0",
                maxWidth === "sm" && "max-w-sm",
                maxWidth === "md" && "max-w-md",
                maxWidth === "lg" && "max-w-lg",
                maxWidth === "xl" && "max-w-xl",
                maxWidth === "2xl" && "max-w-2xl",
                maxWidth === "7xl" && "max-w-7xl xl:max-w-[1440px] 2xl:max-w-[1600px]",
                maxWidth === "full" && "max-w-full",
                !fullWidth && !maxWidth && "max-w-full",
              )}
            >
              <div key={location.pathname} className="w-full flex-1 flex flex-col min-h-0">
                {children}
              </div>
            </div>
          </main>
        </div>
      </div>

      {/* Bottom Navigation - Mobile only */}
      <BottomNavigation />
    </div>
  );
};

export default MainLayout;

