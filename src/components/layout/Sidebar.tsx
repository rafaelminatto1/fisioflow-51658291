import { useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { useNavPreload } from '@/hooks/useIntelligentPreload';
import { useToast } from '@/hooks/use-toast';
import {
  LayoutDashboard,
  Users,
  Calendar,
  CalendarDays,
  Activity,
  Dumbbell,
  DollarSign,
  BarChart3,
  Settings,
  ChevronLeft,
  ChevronRight,
  FileText,
  MessageSquare,
  LogOut,
  LayoutGrid,
  ClipboardList,
  ChevronDown,
  Building2,
  Target,
  Trophy,
  Mail,
  Database,
  Package,
  Video,
  LinkIcon,
  Brain,
  Shield,
  ShieldAlert,
  Receipt,
  BookOpen,
  FlaskConical,
  Search,
  Camera,
  User,
  Zap,
  Move,
  Calculator,
  Clock,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { useAuth } from '@/contexts/AuthContext';
import { useGamification } from '@/hooks/useGamification';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { GlobalCommandPalette } from '@/components/evolution/search/GlobalCommandPalette';
import { ScrollArea } from '@/components/ui/scroll-area';
import { APP_ROUTES } from '@/lib/routing/appRoutes';
import { useWhatsAppUnreadCount } from '@/hooks/useWhatsAppUnreadCount';

const GamificationMiniProfile = ({ collapsed }: { collapsed: boolean }) => {
  const { profile: authProfile } = useAuth();
  const isPatientContext = authProfile?.role === 'paciente' || authProfile?.role === 'patient';
  const patientId = isPatientContext ? authProfile?.id || '' : '';
  const { currentLevel, progressPercentage, currentXp, xpPerLevel } = useGamification(patientId);

  if (!isPatientContext) {
    return null;
  }

  if (collapsed) {
    return (
      <div className="flex flex-col items-center py-2 gap-1 group cursor-help transition-all">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-yellow-400 to-orange-500 flex items-center justify-center text-white font-bold text-[10px] shadow-sm">
          L{currentLevel}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-2 mb-2 p-2.5 rounded-xl bg-card border border-border shadow-sm relative overflow-hidden group">
      <div className="flex items-center justify-between mb-2 relative z-10">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-yellow-400 to-orange-500 flex items-center justify-center text-white shadow-sm">
            <Trophy className="w-3.5 h-3.5" />
          </div>
          <div className="flex flex-col">
            <span className="text-[9px] font-semibold text-muted-foreground uppercase tracking-wider">
              Nível
            </span>
            <span className="text-xs font-bold text-foreground leading-none">
              {currentLevel}
            </span>
          </div>
        </div>
        <div className="flex flex-col items-end">
          <span className="text-[9px] font-semibold text-muted-foreground uppercase tracking-wider">
            XP
          </span>
          <span className="text-[10px] font-bold text-foreground/80">
            {currentXp}/{xpPerLevel}
          </span>
        </div>
      </div>
      <div className="relative z-10">
        <Progress value={progressPercentage} className="h-1 bg-muted" />
      </div>
    </div>
  );
};

// ORDEM FLUXO CLÍNICO 2026 - Title Case Unificado
const mainMenuItems = [
  {
    icon: LayoutDashboard,
    label: 'Dashboard 360°',
    href: APP_ROUTES.DASHBOARD,
  },
  {
    icon: Calendar,
    label: 'Agenda',
    href: APP_ROUTES.AGENDA,
  },
  { icon: Users, label: 'Pacientes', href: APP_ROUTES.PATIENTS },
  {
    icon: MessageSquare,
    label: 'Inbox WhatsApp',
    href: '/crm-whatsapp',
  },
  {
    icon: Target,
    label: 'CRM',
    href: '/crm',
    children: [
      { icon: BookOpen, label: 'Wiki Clínica', href: '/wiki' },
      { icon: FileText, label: 'Notas', href: '/notes' },
    ],
  },
  { icon: LayoutGrid, label: 'Boards', href: '/boards' },
];

const clinicaMenuItems = [
  { icon: ClipboardList, label: 'Avaliação Inicial', href: '/avaliacao-inicial' },
  { icon: Activity, label: 'Evolução Clínica', href: '/evolucao-clinica' },
  { icon: Dumbbell, label: 'Exercícios', href: APP_ROUTES.EXERCISES },
];

const clinicaMaisSubmenu = [
  { icon: Target, label: 'Protocolos', href: '/protocols' },
  { icon: FlaskConical, label: 'Testes Clínicos', href: '/clinical-tests' },
  { icon: ClipboardList, label: 'Modelos de Avaliação', href: '/templates' },
];

const biomecanicaSubmenu = [
  {
    icon: User,
    label: 'Postura & Escoliose',
    href: '/clinical/biomechanics/posture',
  },
  {
    icon: Activity,
    label: 'Corrida & Marcha',
    href: '/clinical/biomechanics/gait',
  },
  {
    icon: Zap,
    label: 'Performance de Salto',
    href: '/clinical/biomechanics/jump',
  },
  {
    icon: Move,
    label: 'Gesto Funcional',
    href: '/clinical/biomechanics/functional',
  },
];

const inteligenciaMenuItems = [
  {
    icon: Brain,
    label: 'Central de IA',
    href: '/inteligencia',
    badge: 'AI',
  },
];

const rotinaSubmenu = [
  { icon: BarChart3, label: 'Briefing do Dia', href: '/briefing' },
  { icon: Activity, label: 'Monitor de Atividades', href: '/monitor' },
  { icon: CalendarDays, label: 'Eventos', href: '/eventos' },
  { icon: Zap, label: 'Automações', href: '/automacoes' },
];

const clinicaGestaoSubmenu = [
  { icon: Video, label: 'Telemedicina', href: '/telemedicine' },
  { icon: MessageSquare, label: 'Comunicação', href: '/communications' },
  { icon: Package, label: 'Estoque', href: '/inventory' },
  { icon: FileText, label: 'Cadastros', href: '/cadastros' },
];

const adminSubmenu = [
  { icon: BarChart3, label: 'Analytics', href: '/admin/analytics' },
  { icon: Building2, label: 'Regional (Enterprise)', href: '/regional' },
  { icon: Users, label: 'Usuários', href: '/admin/users' },
  { icon: Clock, label: 'Pendentes de Aprovação', href: '/admin/usuarios-pendentes' },
  { icon: Shield, label: 'Segurança', href: '/admin/security' },
  { icon: FileText, label: 'Logs de Auditoria', href: '/admin/audit-logs' },
  { icon: Mail, label: 'Convites', href: '/admin/invitations' },
  { icon: Building2, label: 'Organização', href: '/admin/organization' },
  { icon: Database, label: 'CRUD Admin', href: '/admin/crud' },
  { icon: Users, label: 'Cohorts', href: '/admin/cohorts' },
  { icon: Target, label: 'Metas', href: '/admin/goals' },
  { icon: Trophy, label: 'Gamificação', href: '/admin/gamification' },
];

const financeiroSubmenu = [
  { icon: DollarSign, label: 'Financeiro Hub', href: APP_ROUTES.FINANCIAL },
  {
    icon: TrendingUp,
    label: 'Previsão de Receita (IA)',
    href: `${APP_ROUTES.FINANCIAL}?tab=analytics`,
  },
  {
    icon: Receipt,
    label: 'Faturamento e Recibos',
    href: '/financeiro/recibos',
  },
  {
    icon: Calculator,
    label: 'Simulador de Receitas',
    href: '/financeiro/simulador',
  },
  { icon: Users, label: 'Comissões', href: '/financeiro/comissoes' },
  { icon: FileText, label: 'Demonstrativo', href: '/financeiro/demonstrativo' },
];

const configuracoesSubmenu = [
  { icon: Settings, label: 'Geral', href: APP_ROUTES.SETTINGS },
  {
    icon: CalendarDays,
    label: 'Google Calendar',
    href: '/configuracoes/calendario',
  },
  { icon: LinkIcon, label: 'Integrações Google', href: '/integrations' },
  { icon: Brain, label: 'IA e Conhecimento', href: '/configuracoes/ia-conhecimento', adminOnly: true },
];

const SidebarSection = ({
  label,
  collapsed,
  children,
}: {
  label: string;
  collapsed: boolean;
  children: React.ReactNode;
}) => (
  <div className="space-y-0.5">
    {!collapsed && (
      <div className="px-2.5 pt-2.5 pb-1 first:pt-0">
        <span className="text-[10px] font-semibold text-muted-foreground/60 uppercase tracking-wider">
          {label}
        </span>
      </div>
    )}
    {children}
  </div>
);

export function Sidebar() {
  const location = useLocation();
  const isAgenda = location.pathname === '/agenda' || location.pathname.startsWith('/agenda');

  const shouldAutoCollapse = () => {
    if (typeof window === 'undefined') return false;
    const width = window.innerWidth;
    if (isAgenda && width < 1380) return true;
    if (width < 1200) return true;
    return false;
  };

  const [collapsed, setCollapsed] = useState(() => shouldAutoCollapse());
  const userManuallyToggledRef = useRef(false);

  useEffect(() => {
    const handleResize = () => {
      const width = window.innerWidth;
      const targetCollapse = (isAgenda && width < 1380) || width < 1200;
      if (targetCollapse && !collapsed && !userManuallyToggledRef.current) {
        setCollapsed(true);
      } else if (!targetCollapse && collapsed && !userManuallyToggledRef.current) {
        setCollapsed(false);
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [isAgenda, collapsed]);

  useEffect(() => {
    if (isAgenda && typeof window !== 'undefined' && window.innerWidth < 1380) {
      setCollapsed(true);
    }
  }, [location.pathname, isAgenda]);

  const [adminOpen, setAdminOpen] = useState(false);
  const [biomecanicaOpen, setBiomecanicaOpen] = useState(false);
  const [maisOpcoesClinicaOpen, setMaisOpcoesClinicaOpen] = useState(false);
  const [financeiroOpen, setFinanceiroOpen] = useState(false);
  const [configuracoesOpen, setConfiguracoesOpen] = useState(false);
  const [rotinaOpen, setRotinaOpen] = useState(false);
  const [clinicaGestaoOpen, setClinicaGestaoOpen] = useState(false);
  const { toast } = useToast();
  const { profile: sidebarProfile, signOut } = useAuth();
  const isAdmin =
    sidebarProfile?.role === 'admin' ||
    sidebarProfile?.role === 'owner' ||
    (Array.isArray((sidebarProfile as any)?.roles) &&
      ((sidebarProfile as any).roles.includes('admin') ||
        (sidebarProfile as any).roles.includes('owner')));
  const isRecepcionista =
    sidebarProfile?.role === 'recepcionista' ||
    (Array.isArray((sidebarProfile as any)?.roles) &&
      (sidebarProfile as any).roles.includes('recepcionista'));
  const canSeeCrm = isAdmin || isRecepcionista;

  const { preloadRoute } = useNavPreload();
  const whatsappUnread = useWhatsAppUnreadCount();

  const isAdminActive = location.pathname.startsWith('/admin');
  const isBiomecanicaActive =
    location.pathname.startsWith('/clinical/biomechanics') || location.pathname === '/biomechanics';
  const isMaisOpcoesClinicaActive =
    location.pathname === '/protocols' ||
    location.pathname === '/clinical-tests' ||
    location.pathname === '/templates';
  const isFinanceiroActive =
    location.pathname.startsWith('/financial') || location.pathname.startsWith('/financeiro');
  const isConfiguracoesActive =
    location.pathname === '/profile' ||
    location.pathname === '/settings' ||
    location.pathname.startsWith('/configuracoes') ||
    location.pathname === '/integrations';
  const isRotinaActive =
    location.pathname === '/briefing' ||
    location.pathname === '/monitor' ||
    location.pathname === '/eventos' ||
    location.pathname === '/automacoes';
  const isClinicaGestaoActive =
    location.pathname === '/telemedicine' ||
    location.pathname === '/communications' ||
    location.pathname === '/inventory' ||
    location.pathname === '/cadastros';

  const handleLogout = async () => {
    try {
      await signOut();
      toast({ title: 'Logout realizado', description: 'Até breve!' });
    } catch (error) {
      toast({
        title: 'Erro ao sair',
        description: (error as Error)?.message || 'Ocorreu um erro',
        variant: 'destructive',
      });
    }
  };

  const renderMenuItem = (item: any) => {
    const Icon = item.icon;
    const isActive =
      location.pathname === item.href ||
      (item.href !== '/' && location.pathname.startsWith(`${item.href}/`));
    const unread =
      item.href === '/crm-whatsapp' || item.href === '/whatsapp/inbox'
        ? whatsappUnread
        : 0;
    const unreadLabel = unread > 99 ? '99+' : String(unread);

    if (item.children) {
      return (
        <div key={item.href} className="space-y-0.5">
          <Link
            to={item.href}
            onMouseEnter={() => preloadRoute(item.href)}
            className={cn(
              'group relative flex items-center gap-2.5 overflow-hidden rounded-lg transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              collapsed ? 'justify-center h-9 px-2' : 'h-8 px-2.5',
              isActive
                ? 'bg-primary/10 text-primary font-semibold'
                : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground'
            )}
          >
            <div className="relative flex-shrink-0">
              <Icon
                className={cn(
                  'h-4 w-4 transition-colors duration-150',
                  isActive ? 'text-primary' : 'group-hover:text-foreground'
                )}
              />
              {collapsed && unread > 0 && (
                <span className="absolute -right-1.5 -top-1.5 min-w-[14px] h-3.5 px-0.5 rounded-full bg-red-600 text-white text-[8px] font-bold flex items-center justify-center leading-none">
                  {unreadLabel}
                </span>
              )}
            </div>
            {!collapsed && (
              <div className="flex items-center justify-between flex-1 min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-[13px] truncate">{item.label}</span>
                  {unread > 0 && (
                    <span className="min-w-[16px] h-3.5 px-1 rounded-full bg-red-600 text-white text-[8.5px] font-bold flex items-center justify-center leading-none">
                      {unreadLabel}
                    </span>
                  )}
                </div>
                {item.badge && (
                  <Badge className="bg-primary/10 text-primary border-0 text-[9px] h-3.5 px-1 font-bold uppercase ml-auto">
                    {item.badge}
                  </Badge>
                )}
              </div>
            )}
            {isActive && (
              <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 bg-primary rounded-r-full" />
            )}
          </Link>
          {!collapsed && (
            <div className="border-l border-border/60 pl-2 ml-4 my-1 space-y-0.5">
              {item.children?.map((child: any) => {
                const ChildIcon = child.icon;
                const isChildActive = location.pathname === child.href;
                return (
                  <Link
                    key={child.href}
                    to={child.href}
                    state={
                      child.href === '/notes'
                        ? { returnTo: `${location.pathname}${location.search}` }
                        : undefined
                    }
                    className={cn(
                      'flex items-center gap-2 px-2 py-1 rounded-md text-[12px] transition-colors',
                      isChildActive
                        ? 'bg-primary/10 text-primary font-medium'
                        : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'
                    )}
                  >
                    <ChildIcon className="h-3.5 w-3.5 flex-shrink-0" />
                    <span className="truncate">{child.label}</span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      );
    }

    return (
      <Link
        key={item.href}
        to={item.href}
        onMouseEnter={() => preloadRoute(item.href)}
        className={cn(
          'group relative flex items-center gap-2.5 overflow-hidden rounded-lg transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          collapsed ? 'justify-center h-9 px-2' : 'h-8 px-2.5',
          isActive
            ? 'bg-primary/10 text-primary font-semibold'
            : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground'
        )}
      >
        <div className="relative flex-shrink-0">
          <Icon
            className={cn(
              'h-4 w-4 transition-colors duration-150',
              isActive ? 'text-primary' : 'group-hover:text-foreground'
            )}
          />
          {collapsed && unread > 0 && (
            <span className="absolute -right-1.5 -top-1.5 min-w-[14px] h-3.5 px-0.5 rounded-full bg-red-600 text-white text-[8px] font-bold flex items-center justify-center leading-none">
              {unreadLabel}
            </span>
          )}
        </div>
        {!collapsed && (
          <div className="flex items-center justify-between flex-1 min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-[13px] truncate">{item.label}</span>
              {unread > 0 && (
                <span className="min-w-[16px] h-3.5 px-1 rounded-full bg-red-600 text-white text-[8.5px] font-bold flex items-center justify-center leading-none">
                  {unreadLabel}
                </span>
              )}
            </div>
            {item.badge && (
              <Badge className="bg-primary/10 text-primary border-0 text-[9px] h-3.5 px-1 font-bold uppercase ml-auto">
                {item.badge}
              </Badge>
            )}
          </div>
        )}
        {isActive && (
          <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 bg-primary rounded-r-full" />
        )}
      </Link>
    );
  };

  const renderCollapsibleGroup = ({
    label,
    icon: Icon,
    isOpen,
    onOpenChange,
    isActive,
    items,
  }: {
    label: string;
    icon: LucideIcon;
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
    isActive: boolean;
    items: { icon: LucideIcon; label: string; href: string }[];
  }) => {
    return (
      <Collapsible open={isOpen || isActive} onOpenChange={onOpenChange}>
        <CollapsibleTrigger asChild>
          <button
            className={cn(
              'group relative flex items-center justify-between w-full h-8 px-2.5 rounded-lg transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              collapsed ? 'justify-center' : '',
              isActive
                ? 'text-foreground font-semibold bg-muted/40'
                : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground'
            )}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Icon className={cn('h-4 w-4 shrink-0', isActive ? 'text-primary' : '')} />
              {!collapsed && (
                <span className="text-[13px] truncate">{label}</span>
              )}
            </div>
            {!collapsed && (
              <ChevronDown
                className={cn(
                  'h-3.5 w-3.5 shrink-0 text-muted-foreground/60 transition-transform duration-200',
                  (isOpen || isActive) && 'rotate-180'
                )}
              />
            )}
          </button>
        </CollapsibleTrigger>
        {!collapsed && (
          <CollapsibleContent className="border-l border-border/60 pl-2 ml-4 my-1 space-y-0.5 animate-in slide-in-from-top-1 duration-150">
            {items.map((subItem) => {
              const SubIcon = subItem.icon;
              const isSubActive =
                location.pathname === subItem.href ||
                location.pathname + location.search === subItem.href;
              return (
                <Link
                  key={subItem.href}
                  to={subItem.href}
                  onMouseEnter={() => preloadRoute(subItem.href)}
                  className={cn(
                    'flex items-center gap-2 px-2 py-1 rounded-md text-[12px] transition-colors',
                    isSubActive
                      ? 'bg-primary/10 text-primary font-medium'
                      : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'
                  )}
                >
                  <SubIcon className="h-3.5 w-3.5 flex-shrink-0" />
                  <span className="truncate">{subItem.label}</span>
                </Link>
              );
            })}
          </CollapsibleContent>
        )}
      </Collapsible>
    );
  };

  return (
    <>
      <GlobalCommandPalette />
      <div
        id="main-navigation"
        tabIndex={-1}
        className={cn(
          'sticky top-0 z-50 hidden h-screen max-h-screen flex-col overflow-hidden border-r border-border/70 bg-card transition-[width] duration-200 ease-out md:flex',
          collapsed ? 'w-[60px]' : 'w-[200px]'
        )}
      >
        {/* Header Compacto */}
        <div className="relative border-b border-border/60 px-3 py-2.5 shrink-0">
          <div className="flex items-center justify-between">
            <Link to="/agenda" className="flex items-center gap-2.5 group min-w-0">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-primary">
                <Activity className="h-4 w-4" />
              </div>
              {!collapsed && (
                <div className="flex flex-col min-w-0 animate-in fade-in slide-in-from-left-1">
                  <span className="text-[13px] font-bold tracking-tight text-foreground truncate">
                    FisioFlow
                  </span>
                  <span className="text-[8.5px] font-bold uppercase leading-none tracking-wider text-primary">
                    Mooca Fisio
                  </span>
                </div>
              )}
            </Link>
            {!collapsed && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => {
                  userManuallyToggledRef.current = true;
                  setCollapsed(true);
                }}
                className="h-6 w-6 shrink-0 rounded-md text-muted-foreground hover:text-foreground"
                aria-label="Minimizar sidebar"
                title="Minimizar sidebar"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </Button>
            )}
          </div>
          {collapsed && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => {
                userManuallyToggledRef.current = true;
                setCollapsed(false);
              }}
              className="absolute -right-3 top-1/2 z-50 h-6 w-6 -translate-y-1/2 rounded-full border border-border bg-card shadow-sm text-muted-foreground hover:text-foreground"
              aria-label="Expandir sidebar"
              title="Expandir sidebar"
            >
              <ChevronRight className="w-3 h-3" />
            </Button>
          )}
        </div>

        {/* Quick Search Ultra Slim */}
        {!collapsed && (
          <div className="px-2.5 pt-2.5 pb-1 shrink-0">
            <button
              onClick={() => document.dispatchEvent(new CustomEvent('open-command-palette'))}
              aria-label="Buscar paciente... (⌘K)"
              data-testid="open-global-search"
              className="group flex h-8 w-full items-center justify-between rounded-lg border border-border/60 bg-muted/40 px-2.5 transition-colors hover:border-primary/30 hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="flex items-center gap-2 text-muted-foreground group-hover:text-foreground transition-colors min-w-0">
                <Search className="h-3.5 w-3.5 shrink-0" />
                <span className="text-[12px] truncate">Buscar...</span>
              </div>
              <kbd className="h-4 px-1 rounded bg-background border border-border text-[9px] font-semibold text-muted-foreground">
                ⌘K
              </kbd>
            </button>
          </div>
        )}

        {/* Scrollable Navigation */}
        <ScrollArea className="flex-1 min-h-0 px-2 py-1">
          <div className="space-y-2.5 pb-4">
            <SidebarSection label="Atendimento" collapsed={collapsed}>
              {mainMenuItems
                .filter(
                  (item) =>
                    !['/crm', '/crm-whatsapp'].includes(item.href) || canSeeCrm
                )
                .map(renderMenuItem)}
            </SidebarSection>

            <SidebarSection label="Clínica" collapsed={collapsed}>
              {clinicaMenuItems.map(renderMenuItem)}

              {renderCollapsibleGroup({
                label: 'Mais Opções',
                icon: LayoutGrid,
                isOpen: maisOpcoesClinicaOpen,
                onOpenChange: setMaisOpcoesClinicaOpen,
                isActive: isMaisOpcoesClinicaActive,
                items: clinicaMaisSubmenu,
              })}

              {renderCollapsibleGroup({
                label: 'Biomecânica',
                icon: Camera,
                isOpen: biomecanicaOpen,
                onOpenChange: setBiomecanicaOpen,
                isActive: isBiomecanicaActive,
                items: [
                  { icon: LayoutDashboard, label: 'Dashboard Lab', href: '/biomechanics' },
                  ...biomecanicaSubmenu,
                ],
              })}
            </SidebarSection>

            <SidebarSection label="Inteligência & IA" collapsed={collapsed}>
              {inteligenciaMenuItems.map(renderMenuItem)}
            </SidebarSection>

            <SidebarSection label="Gestão & Operação" collapsed={collapsed}>
              {renderCollapsibleGroup({
                label: 'Rotina Diária',
                icon: CalendarDays,
                isOpen: rotinaOpen,
                onOpenChange: setRotinaOpen,
                isActive: isRotinaActive,
                items: rotinaSubmenu,
              })}

              {renderCollapsibleGroup({
                label: 'Gestão da Clínica',
                icon: Building2,
                isOpen: clinicaGestaoOpen,
                onOpenChange: setClinicaGestaoOpen,
                isActive: isClinicaGestaoActive,
                items: clinicaGestaoSubmenu,
              })}

              {isAdmin &&
                renderCollapsibleGroup({
                  label: 'Financeiro',
                  icon: DollarSign,
                  isOpen: financeiroOpen,
                  onOpenChange: setFinanceiroOpen,
                  isActive: isFinanceiroActive,
                  items: financeiroSubmenu,
                })}
            </SidebarSection>

            <SidebarSection label="Configurações" collapsed={collapsed}>
              {renderCollapsibleGroup({
                label: 'Configurações',
                icon: Settings,
                isOpen: configuracoesOpen,
                onOpenChange: setConfiguracoesOpen,
                isActive: isConfiguracoesActive,
                items: configuracoesSubmenu.filter((item) => !item.adminOnly || isAdmin),
              })}

              {isAdmin &&
                renderCollapsibleGroup({
                  label: 'Painel Admin',
                  icon: ShieldAlert,
                  isOpen: adminOpen,
                  onOpenChange: setAdminOpen,
                  isActive: isAdminActive,
                  items: adminSubmenu,
                })}
            </SidebarSection>
          </div>
        </ScrollArea>

        {/* Footer Compacto */}
        <div className="shrink-0 p-2 border-t border-border/60">
          <GamificationMiniProfile collapsed={collapsed} />
          <Button
            variant="ghost"
            onClick={handleLogout}
            className={cn(
              'w-full justify-start gap-2.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive rounded-lg transition-colors h-8 px-2.5 text-[12px] font-medium group',
              collapsed ? 'px-0 justify-center' : ''
            )}
          >
            <LogOut className="h-4 w-4 shrink-0 group-hover:-translate-x-0.5 transition-transform" />
            {!collapsed && <span>Sair</span>}
          </Button>
        </div>
      </div>
    </>
  );
}
