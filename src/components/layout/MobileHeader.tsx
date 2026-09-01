/**
 * Mobile Header - Migrated to Neon/Cloudflare
 */

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import { Menu } from "lucide-react";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { ThemeControls } from "@/components/ui/theme";
import { Link, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useUserProfile } from "@/hooks/useUserProfile";
import { useToast } from "@/hooks/use-toast";
import fisioflowLogo from "@/assets/logo.avif";
import { OptimizedImage } from "@/components/ui/OptimizedImage";
import {
  LayoutDashboard,
  Users,
  Calendar,
  Activity,
  DollarSign,
  BarChart3,
  Settings,
  Brain,
  MessageSquare,
  LogOut,
  LayoutGrid,
  ClipboardList,
  FlaskConical,
  Target,
  CalendarDays,
  Package,
  MessageCircle,
  BookOpen,
} from "lucide-react";

const menuGroups = [
  {
    label: "Atendimento",
    items: [
      { icon: Calendar, label: "AGENDA", href: "/agenda" },
      { icon: Users, label: "Pacientes", href: "/patients" },
      { icon: MessageSquare, label: "Inbox WhatsApp", href: "/crm-whatsapp" },
      { icon: Target, label: "CRM", href: "/crm" },
    ],
  },
  {
    label: "Clínica",
    items: [
      { icon: Activity, label: "Exercícios", href: "/exercises" },
      { icon: Target, label: "Protocolos", href: "/protocols" },
      { icon: FlaskConical, label: "Testes Clínicos", href: "/clinical-tests" },
      { icon: ClipboardList, label: "Avaliações", href: "/templates" },
      { icon: BookOpen, label: "Biblioteca Clínica", href: "/clinical-library" },
    ],
  },
  {
    label: "Inteligência & IA",
    items: [
      {
        icon: LayoutDashboard,
        label: "Smart Dashboard",
        href: "/smart-dashboard",
      },
      { icon: Brain, label: "Assistente IA", href: "/smart-ai" },
      { icon: BarChart3, label: "Analytics Avançado", href: "/analytics" },
    ],
  },
  {
    label: "Gestão & Operação",
    items: [
      { icon: CalendarDays, label: "Eventos", href: "/eventos" },
      { icon: LayoutGrid, label: "Boards", href: "/boards" },
      { icon: Package, label: "Estoque", href: "/inventory" },
      { icon: MessageSquare, label: "Comunicação", href: "/communications" },
      { icon: DollarSign, label: "Financeiro", href: "/financial" },
      { icon: Settings, label: "Configurações", href: "/profile" },
    ],
  },
];

export function MobileHeader() {
  const location = useLocation();
  const { toast } = useToast();

  const { signOut: contextSignOut } = useAuth();
  const { profile, getFormattedName, getInitials } = useUserProfile();
  const formattedName = getFormattedName();
  const initials = getInitials();
  const roleLabel =
    profile?.role === "admin"
      ? "Administrador"
      : profile?.role === "fisioterapeuta"
        ? "Fisioterapeuta"
        : profile?.role === "recepcionista"
          ? "Recepcionista"
          : profile?.role === "estagiario"
            ? "Estagiário"
            : profile?.role === "paciente"
              ? "Paciente"
              : profile?.role || "Usuário";

  const handleLogout = async () => {
    try {
      await contextSignOut();
      toast({ title: "Logout realizado", description: "Até breve!" });
    } catch (error) {
      toast({
        title: "Erro ao sair",
        description: (error as Error).message || "Ocorreu um erro",
        variant: "destructive",
      });
    }
  };

  return (
    <header className="md:hidden fixed top-0 left-0 right-0 z-40 h-16 bg-card border-b border-slate-200/50 dark:border-slate-800/50 shadow-sm safe-area-inset-top transition-all duration-300">
      <div className="flex items-center justify-between h-full px-4">
        {/* Menu Hambúrguer */}
        <Sheet>
          <SheetTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="hover:bg-slate-100 dark:hover:bg-slate-800 touch-target h-10 w-10 rounded-xl transition-all active:scale-95"
              aria-label="Abrir menu"
              data-testid="mobile-menu"
            >
              <Menu className="w-6 h-6 text-slate-600 dark:text-slate-300" />
            </Button>
          </SheetTrigger>
          <SheetContent
            side="left"
            className="w-[300px] p-0 bg-white dark:bg-slate-950 border-r border-slate-200 dark:border-slate-800 shadow-2xl"
          >
            <SheetTitle className="sr-only">Menu principal de navegação</SheetTitle>
            <div className="flex flex-col h-full">
              {/* Header do Menu */}
              <div className="p-6 border-b border-slate-100 dark:border-slate-800/50 flex items-center justify-center bg-slate-50/50 dark:bg-slate-900/30">
                <Link
                  to="/agenda"
                  className="flex items-center gap-3 active:scale-95 transition-transform"
                >
                  <OptimizedImage
                    src={fisioflowLogo}
                    alt="FisioFlow"
                    width={100}
                    className="h-9 w-auto"
                    priority
                  />
                </Link>
              </div>

              {/* Menu Items */}
              <nav className="flex-1 overflow-y-auto p-4 space-y-6 scrollbar-hide">
                {menuGroups.map((group) => (
                  <div key={group.label} className="space-y-2">
                    <p className="px-4 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">
                      {group.label}
                    </p>
                    <div className="space-y-1">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const isActive = location.pathname === item.href;

                        return (
                          <SheetTrigger key={item.href} asChild>
                            <Link to={item.href}>
                              <Button
                                variant={isActive ? "default" : "ghost"}
                                className={cn(
                                  "w-full justify-start transition-all duration-300 h-12 rounded-xl touch-target",
                                  isActive
                                    ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-lg shadow-slate-900/20 font-bold"
                                    : "text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-white",
                                )}
                              >
                                <Icon
                                  className={cn(
                                    "w-5 h-5 mr-3 transition-transform duration-300",
                                    isActive ? "scale-110" : "",
                                  )}
                                />
                                <span className="text-sm">{item.label}</span>
                              </Button>
                            </Link>
                          </SheetTrigger>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </nav>

              {/* Footer com Perfil e Logout */}
              <div className="p-4 border-t border-slate-100 dark:border-slate-800/50 space-y-3 bg-slate-50/30 dark:bg-slate-900/20">
                <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-3">
                  <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center shadow-inner-border">
                    <span className="text-primary font-black text-sm">{initials}</span>
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-black text-slate-900 dark:text-white truncate">
                      {formattedName}
                    </p>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                      {roleLabel}
                    </p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  onClick={handleLogout}
                  aria-label="Sair da conta (logout)"
                  className="w-full justify-start hover:bg-red-50 dark:hover:bg-red-900/20 hover:text-red-600 dark:hover:text-red-400 h-12 rounded-xl transition-all"
                >
                  <LogOut className="w-5 h-5 mr-3" />
                  <span className="font-bold text-sm">Encerrar Sessão</span>
                </Button>
              </div>
            </div>
          </SheetContent>
        </Sheet>

        {/* Logo */}
        <Link to="/agenda" className="flex items-center gap-2 active:scale-95 transition-transform">
          <OptimizedImage
            src={fisioflowLogo}
            alt="FisioFlow"
            width={80}
            className="h-7 w-auto"
            priority
          />
        </Link>

        {/* Notificações e Tema */}
        <div className="flex items-center gap-1">
          <ThemeControls />
          <NotificationBell />
        </div>
      </div>
    </header>
  );
}
