import { useState } from 'react';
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
      <div className="flex flex-col items-center py-4 gap-1 group cursor-help transition-all duration-300">
        <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-yellow-400 to-orange-500 flex items-center justify-center text-white font-black text-xs shadow-premium-sm group-hover:shadow-premium-md group-hover:scale-110 transition-all duration-500">
          L{currentLevel}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-3 my-4 p-4 rounded-[1.5rem] bg-card border border-border shadow-sm hover:shadow-md transition-all duration-500 relative overflow-hidden group">
      <div className="absolute -right-4 -top-4 w-16 h-16 bg-yellow-400/5 rounded-full blur-2xl group-hover:bg-yellow-400/10 transition-colors" />
      <div className="flex items-center justify-between mb-3 relative z-10">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-yellow-400 to-orange-500 flex items-center justify-center text-white shadow-lg shadow-yellow-500/20 group-hover:scale-110 transition-transform duration-500">
            <Trophy className="w-4.5 h-4.5" />
          </div>
          <div className="flex flex-col">
            <span className="text-[9px] font-black text-slate-400 uppercase tracking-[0.1em]">
              Nível
            </span>
            <span className="text-sm font-black text-slate-900 dark:text-white leading-none">
              {currentLevel}
            </span>
          </div>
        </div>
        <div className="flex flex-col items-end">
          <span className="text-[9px] font-black text-slate-400 uppercase tracking-[0.1em]">
            XP
          </span>
          <span className="text-[10px] font-black text-slate-700 dark:text-slate-300">
            {currentXp}/{xpPerLevel}
          </span>
        </div>
      </div>
      <div className="relative z-10">
        <Progress value={progressPercentage} className="h-1.5 bg-slate-100 dark:bg-slate-800" />
      </div>
    </div>
  );
};

// ORDEM FLUXO CLÍNICO 2026
const mainMenuItems = [
  {
    icon: LayoutDashboard,
    label: 'Dashboard 360°',
    href: APP_ROUTES.DASHBOARD,
  },
  {
    icon: Calendar,
    label: 'AGENDA',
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
  { icon: ClipboardList, label: 'Avaliações', href: '/templates' },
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
    label: 'Central de IA & Inteligência',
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
  <div className="space-y-1">
    {!collapsed && (
      <div className="px-4 pt-2 pb-1 first:pt-0">
        <span className="text-[10px] font-black text-muted-foreground/40 uppercase tracking-[0.2em]">
          {label}
        </span>
      </div>
    )}
    {children}
  </div>
);

export function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [biomecanicaOpen, setBiomecanicaOpen] = useState(false);
  const [maisOpcoesClinicaOpen, setMaisOpcoesClinicaOpen] = useState(false);
  const [financeiroOpen, setFinanceiroOpen] = useState(false);
  const [configuracoesOpen, setConfiguracoesOpen] = useState(false);
  const [rotinaOpen, setRotinaOpen] = useState(false);
  const [clinicaGestaoOpen, setClinicaGestaoOpen] = useState(false);
  const location = useLocation();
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
  // CRM/WhatsApp: admin + recepcionista (fisio/estagiário não veem).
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
        <div>
          <Link
            key={item.href}
            to={item.href}
            onMouseEnter={() => preloadRoute(item.href)}
            className={cn(
              'group relative flex items-center gap-3 overflow-hidden rounded-xl transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
              collapsed ? 'justify-center px-2 py-3' : 'px-3 py-2.5',
              isActive
                ? 'bg-primary/10 text-primary font-extrabold'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            <div className="relative flex-shrink-0">
              <Icon
                className={cn(
                  'h-[18px] w-[18px] transition-colors duration-150',
                  isActive ? 'text-primary' : 'group-hover:text-primary'
                )}
              />
              {collapsed && unread > 0 && (
                <span className="absolute -right-1.5 -top-1.5 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[9px] font-black flex items-center justify-center leading-none shadow-sm">
                  {unreadLabel}
                </span>
              )}
            </div>
            {!collapsed && (
              <div className="flex items-center justify-between flex-1">
                <span className="text-xs font-bold tracking-[0.035em]">{item.label}</span>
                {unread > 0 ? (
                  <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-red-600 text-white text-[10px] font-black flex items-center justify-center leading-none shadow-sm">
                    {unreadLabel}
                  </span>
                ) : (
                  item.badge && (
                    <Badge className="bg-primary/10 text-primary border-0 text-[9px] h-4 px-1.5 font-black uppercase">
                      {item.badge}
                    </Badge>
                  )
                )}
              </div>
            )}
            {isActive && (
              <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-7 bg-primary rounded-r-full" />
            )}
          </Link>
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
                  'flex items-center gap-2 px-3 py-1.5 rounded-lg text-[11px] font-medium transition-colors',
                  isChildActive
                    ? 'bg-primary/10 text-primary'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                )}
              >
                <ChildIcon className="h-3.5 w-3.5 flex-shrink-0" />
                {child.label}
              </Link>
            );
          })}
        </div>
      );
    }

    return (
      <Link
        key={item.href}
        to={item.href}
        onMouseEnter={() => preloadRoute(item.href)}
        className={cn(
          'group relative flex items-center gap-3 overflow-hidden rounded-xl transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
          collapsed ? 'justify-center px-2 py-3' : 'px-3 py-2.5',
          isActive
            ? 'bg-primary/10 text-primary font-extrabold'
            : 'text-muted-foreground hover:bg-muted hover:text-foreground'
        )}
      >
        <div className="relative flex-shrink-0">
          <Icon
            className={cn(
              'h-[18px] w-[18px] transition-colors duration-150',
              isActive ? 'text-primary' : 'group-hover:text-primary'
            )}
          />
          {collapsed && unread > 0 && (
            <span className="absolute -right-1.5 -top-1.5 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[9px] font-black flex items-center justify-center leading-none shadow-sm">
              {unreadLabel}
            </span>
          )}
        </div>
        {!collapsed && (
          <div className="flex items-center justify-between flex-1">
            <span className="text-xs font-bold tracking-[0.035em]">{item.label}</span>
            {unread > 0 ? (
              <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-red-600 text-white text-[10px] font-black flex items-center justify-center leading-none shadow-sm">
                {unreadLabel}
              </span>
            ) : (
              item.badge && (
                <Badge className="bg-primary/10 text-primary border-0 text-[9px] h-4 px-1.5 font-black uppercase">
                  {item.badge}
                </Badge>
              )
            )}
          </div>
        )}
        {isActive && (
          <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-7 bg-primary rounded-r-full" />
        )}
      </Link>
    );
  };

  return (
    <>
      <GlobalCommandPalette />
      <div
        id="main-navigation"
        tabIndex={-1}
        className={cn(
          'sticky top-0 z-50 hidden h-screen max-h-screen flex-col overflow-hidden border-r border-border bg-card transition-[width] duration-200 ease-out md:flex',
          collapsed ? 'w-[76px]' : 'w-[248px]'
        )}
      >
        <div className="relative border-b border-border px-4 py-4">
          <div className="flex items-center justify-between">
            <Link to="/agenda" className="flex items-center gap-3 group">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-primary/15 bg-primary/10">
                <Activity className="h-6 w-6 text-primary" />
              </div>
              {!collapsed && (
                <div className="flex flex-col animate-in fade-in slide-in-from-left-2">
                  <span className="text-lg font-black tracking-tight text-foreground">
                    FisioFlow
                  </span>
                  <span className="text-[9px] font-extrabold uppercase leading-none tracking-[0.16em] text-primary">
                    Mooca Fisio
                  </span>
                </div>
              )}
            </Link>
            {!collapsed && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setCollapsed(true)}
                className="h-8 w-8 shrink-0 rounded-xl transition-opacity"
                aria-label="Minimizar sidebar"
                title="Minimizar sidebar"
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
            )}
          </div>
          {collapsed && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setCollapsed(false)}
              className="absolute -right-4 top-1/2 z-50 h-8 w-8 -translate-y-1/2 rounded-full border border-border bg-card shadow-sm"
              aria-label="Expandir sidebar"
              title="Expandir sidebar"
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          )}
        </div>

        {/* Quick Search Hint (UX Skill: Fast Access) */}
        {!collapsed && (
          <div className="px-4 mb-2">
            <button
              onClick={() => document.dispatchEvent(new CustomEvent('open-command-palette'))}
              aria-label="Buscar paciente... (⌘K)"
              data-testid="open-global-search"
              className="group flex h-10 w-full items-center justify-between rounded-xl border border-border bg-muted/60 px-3 transition-colors hover:border-primary/25 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="flex items-center gap-2 text-muted-foreground group-hover:text-primary/70 transition-colors">
                <Search className="h-4 w-4" />
                <span className="text-[11px] font-bold tracking-wide">Buscar paciente...</span>
              </div>
              <kbd className="h-5 px-1.5 rounded bg-background border border-border text-[9px] font-black text-muted-foreground">
                ⌘ K
              </kbd>
            </button>
          </div>
        )}

        {/* Navigation */}
        <ScrollArea className="flex-1 min-h-0 px-3 py-2">
          <div className="space-y-3">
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
              
              <Collapsible
                open={maisOpcoesClinicaOpen || isMaisOpcoesClinicaActive}
                onOpenChange={setMaisOpcoesClinicaOpen}
              >
                <CollapsibleTrigger asChild>
                  <button
                    className={cn(
                      'flex items-center justify-between w-full px-4 py-3 rounded-2xl transition-all duration-500 group',
                      isMaisOpcoesClinicaActive
                        ? 'bg-slate-50 dark:bg-slate-800/30 text-slate-900 dark:text-white font-black'
                        : 'text-slate-500'
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <LayoutGrid className="h-5 w-5" />
                      {!collapsed && (
                        <span className="text-xs font-bold uppercase tracking-widest">
                          Mais Opções
                        </span>
                      )}
                    </div>
                    {!collapsed && (
                      <ChevronDown
                        className={cn(
                          'h-3.5 w-3.5 transition-transform',
                          (maisOpcoesClinicaOpen || isMaisOpcoesClinicaActive) && 'rotate-180'
                        )}
                      />
                    )}
                  </button>
                </CollapsibleTrigger>
                <CollapsibleContent className="pl-9 space-y-1 mt-1 animate-in slide-in-from-top-2">
                  {clinicaMaisSubmenu.map((item) => {
                    const SubIcon = item.icon;
                    const isSubActive = location.pathname === item.href;
                    return (
                      <Link
                        key={item.href}
                        to={item.href}
                        onMouseEnter={() => preloadRoute(item.href)}
                        className={cn(
                          'flex items-center gap-2 px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all',
                          isSubActive
                            ? 'text-primary bg-primary/5'
                            : 'text-muted-foreground hover:text-foreground hover:pl-4'
                        )}
                      >
                        <SubIcon className="h-3.5 w-3.5 flex-shrink-0" />
                        {!collapsed && item.label}
                      </Link>
                    );
                  })}
                </CollapsibleContent>
              </Collapsible>

              <Collapsible
                open={biomecanicaOpen || isBiomecanicaActive}
                onOpenChange={setBiomecanicaOpen}
              >
                <CollapsibleTrigger asChild>
                  <button
                    className={cn(
                      'flex items-center justify-between w-full px-4 py-3 rounded-2xl transition-all duration-500 group',
                      isBiomecanicaActive
                        ? 'bg-slate-50 dark:bg-slate-800/30 text-slate-900 dark:text-white font-black'
                        : 'text-slate-500'
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <Camera className="h-5 w-5" />
                      {!collapsed && (
                        <span className="text-xs font-bold uppercase tracking-widest">
                          Biomecânica
                        </span>
                      )}
                    </div>
                    {!collapsed && (
                      <ChevronDown
                        className={cn(
                          'h-3.5 w-3.5 transition-transform',
                          (biomecanicaOpen || isBiomecanicaActive) && 'rotate-180'
                        )}
                      />
                    )}
                  </button>
                </CollapsibleTrigger>
                <CollapsibleContent className="pl-9 space-y-1 mt-1 animate-in slide-in-from-top-2">
                  <Link
                    to="/biomechanics"
                    onMouseEnter={() => preloadRoute('/biomechanics')}
                    className={cn(
                      'flex items-center gap-2 px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all',
                      location.pathname === '/biomechanics'
                        ? 'text-primary bg-primary/5 font-black'
                        : 'text-muted-foreground hover:text-foreground hover:pl-4'
                    )}
                  >
                    <LayoutDashboard className="h-3.5 w-3.5 flex-shrink-0" />
                    {!collapsed && 'Dashboard Lab'}
                  </Link>
                  {biomecanicaSubmenu.map((item) => {
                    const SubIcon = item.icon;
                    const isSubActive = location.pathname + location.search === item.href;
                    return (
                      <Link
                        key={item.href}
                        to={item.href}
                        onMouseEnter={() => preloadRoute(item.href)}
                        className={cn(
                          'flex items-center gap-2 px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all',
                          isSubActive
                            ? 'text-primary bg-primary/5'
                            : 'text-muted-foreground hover:text-foreground hover:pl-4'
                        )}
                      >
                        <SubIcon className="h-3.5 w-3.5 flex-shrink-0" />
                        {!collapsed && item.label}
                      </Link>
                    );
                  })}
                </CollapsibleContent>
              </Collapsible>
            </SidebarSection>

            <SidebarSection label="Inteligência & IA" collapsed={collapsed}>
              {inteligenciaMenuItems.map(renderMenuItem)}
            </SidebarSection>

            <SidebarSection label="Gestão & Operação" collapsed={collapsed}>
              <Collapsible open={rotinaOpen || isRotinaActive} onOpenChange={setRotinaOpen}>
                <CollapsibleTrigger asChild>
                  <button
                    className={cn(
                      'flex items-center justify-between w-full px-4 py-3 rounded-2xl transition-all duration-500 group',
                      isRotinaActive
                        ? 'bg-slate-50 dark:bg-slate-800/30 text-slate-900 dark:text-white font-black'
                        : 'text-slate-500'
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <CalendarDays className="h-5 w-5" />
                      {!collapsed && (
                        <span className="text-xs font-bold uppercase tracking-widest">
                          Rotina Diária
                        </span>
                      )}
                    </div>
                    {!collapsed && (
                      <ChevronDown
                        className={cn(
                          'h-3.5 w-3.5 transition-transform',
                          (rotinaOpen || isRotinaActive) && 'rotate-180'
                        )}
                      />
                    )}
                  </button>
                </CollapsibleTrigger>
                <CollapsibleContent className="pl-9 space-y-1 mt-1 animate-in slide-in-from-top-2">
                  {rotinaSubmenu.map((item) => {
                    const SubIcon = item.icon;
                    const isSubActive = location.pathname === item.href;
                    return (
                      <Link
                        key={item.href}
                        to={item.href}
                        onMouseEnter={() => preloadRoute(item.href)}
                        className={cn(
                          'flex items-center gap-2 px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all',
                          isSubActive
                            ? 'text-primary bg-primary/5'
                            : 'text-muted-foreground hover:text-foreground hover:pl-4'
                        )}
                      >
                        <SubIcon className="h-3.5 w-3.5 flex-shrink-0" />
                        {!collapsed && item.label}
                      </Link>
                    );
                  })}
                </CollapsibleContent>
              </Collapsible>

              <Collapsible
                open={clinicaGestaoOpen || isClinicaGestaoActive}
                onOpenChange={setClinicaGestaoOpen}
              >
                <CollapsibleTrigger asChild>
                  <button
                    className={cn(
                      'flex items-center justify-between w-full px-4 py-3 rounded-2xl transition-all duration-500 group',
                      isClinicaGestaoActive
                        ? 'bg-slate-50 dark:bg-slate-800/30 text-slate-900 dark:text-white font-black'
                        : 'text-slate-500'
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <Building2 className="h-5 w-5" />
                      {!collapsed && (
                        <span className="text-xs font-bold uppercase tracking-widest">
                          Gestão da Clínica
                        </span>
                      )}
                    </div>
                    {!collapsed && (
                      <ChevronDown
                        className={cn(
                          'h-3.5 w-3.5 transition-transform',
                          (clinicaGestaoOpen || isClinicaGestaoActive) && 'rotate-180'
                        )}
                      />
                    )}
                  </button>
                </CollapsibleTrigger>
                <CollapsibleContent className="pl-9 space-y-1 mt-1 animate-in slide-in-from-top-2">
                  {clinicaGestaoSubmenu.map((item) => {
                    const SubIcon = item.icon;
                    const isSubActive = location.pathname === item.href;
                    return (
                      <Link
                        key={item.href}
                        to={item.href}
                        onMouseEnter={() => preloadRoute(item.href)}
                        className={cn(
                          'flex items-center gap-2 px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all',
                          isSubActive
                            ? 'text-primary bg-primary/5'
                            : 'text-muted-foreground hover:text-foreground hover:pl-4'
                        )}
                      >
                        <SubIcon className="h-3.5 w-3.5 flex-shrink-0" />
                        {!collapsed && item.label}
                      </Link>
                    );
                  })}
                </CollapsibleContent>
              </Collapsible>
              {isAdmin && (
                <Collapsible
                  open={financeiroOpen || isFinanceiroActive}
                  onOpenChange={setFinanceiroOpen}
                >
                  <CollapsibleTrigger asChild>
                    <button
                      className={cn(
                        'flex items-center justify-between w-full px-4 py-3 rounded-2xl transition-all duration-500 group',
                        isFinanceiroActive
                          ? 'bg-slate-50 dark:bg-slate-800/30 text-slate-900 dark:text-white font-black'
                          : 'text-slate-500'
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <DollarSign className="h-5 w-5" />
                        {!collapsed && (
                          <span className="text-xs font-bold uppercase tracking-widest">
                            Financeiro
                          </span>
                        )}
                      </div>
                      {!collapsed && (
                        <ChevronDown
                          className={cn(
                            'h-3.5 w-3.5 transition-transform',
                            (financeiroOpen || isFinanceiroActive) && 'rotate-180'
                          )}
                        />
                      )}
                    </button>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="pl-9 space-y-1 mt-1 animate-in slide-in-from-top-2">
                    {financeiroSubmenu.map((item) => {
                      const SubIcon = item.icon;
                      return (
                        <Link
                          key={item.href}
                          to={item.href}
                          onMouseEnter={() => preloadRoute(item.href)}
                          className={cn(
                            'flex items-center gap-2 px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all',
                            location.pathname === item.href
                              ? 'text-primary bg-primary/5'
                              : 'text-muted-foreground hover:text-foreground hover:pl-4'
                          )}
                        >
                          <SubIcon className="h-3.5 w-3.5 flex-shrink-0" />
                          {!collapsed && item.label}
                        </Link>
                      );
                    })}
                  </CollapsibleContent>
                </Collapsible>
              )}
            </SidebarSection>

            <SidebarSection label="Configurações" collapsed={collapsed}>
              <Collapsible
                open={configuracoesOpen || isConfiguracoesActive}
                onOpenChange={setConfiguracoesOpen}
              >
                <CollapsibleTrigger asChild>
                  <button
                    className={cn(
                      'flex items-center justify-between w-full px-4 py-3 rounded-2xl transition-all duration-500 group',
                      isConfiguracoesActive
                        ? 'bg-slate-50 dark:bg-slate-800/30 text-slate-900 dark:text-white font-black'
                        : 'text-slate-500'
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <Settings className="h-5 w-5" />
                      {!collapsed && (
                        <span className="text-xs font-bold uppercase tracking-widest">
                          Configurações
                        </span>
                      )}
                    </div>
                    {!collapsed && (
                      <ChevronDown
                        className={cn(
                          'h-3.5 w-3.5 transition-transform',
                          (configuracoesOpen || isConfiguracoesActive) && 'rotate-180'
                        )}
                      />
                    )}
                  </button>
                </CollapsibleTrigger>
                <CollapsibleContent className="pl-9 space-y-1 mt-1 animate-in slide-in-from-top-2">
                  {configuracoesSubmenu.filter((item) => !item.adminOnly || isAdmin).map((item) => {
                    const SubIcon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        to={item.href}
                        onMouseEnter={() => preloadRoute(item.href)}
                        className={cn(
                          'flex items-center gap-2 px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all',
                          location.pathname === item.href
                            ? 'text-primary bg-primary/5'
                            : 'text-muted-foreground hover:text-foreground hover:pl-4'
                        )}
                      >
                        <SubIcon className="h-3.5 w-3.5 flex-shrink-0" />
                        {!collapsed && item.label}
                      </Link>
                    );
                  })}
                </CollapsibleContent>
              </Collapsible>
              {isAdmin && (
                <Collapsible open={adminOpen || isAdminActive} onOpenChange={setAdminOpen}>
                  <CollapsibleTrigger asChild>
                    <button
                      className={cn(
                        'flex items-center justify-between w-full px-4 py-3 rounded-2xl transition-all duration-500 group',
                        isAdminActive
                          ? 'bg-slate-50 dark:bg-slate-800/30 text-slate-900 dark:text-white font-black'
                          : 'text-slate-500'
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <ShieldAlert className="h-5 w-5" />
                        {!collapsed && (
                          <span className="text-xs font-bold uppercase tracking-widest">
                            Painel Admin
                          </span>
                        )}
                      </div>
                      {!collapsed && (
                        <ChevronDown
                          className={cn(
                            'h-3.5 w-3.5 transition-transform',
                            (adminOpen || isAdminActive) && 'rotate-180'
                          )}
                        />
                      )}
                    </button>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="pl-9 space-y-1 mt-1 animate-in slide-in-from-top-2">
                    {adminSubmenu.map((item) => {
                      const AdminIcon = item.icon;
                      return (
                        <Link
                          key={item.href}
                          to={item.href}
                          onMouseEnter={() => preloadRoute(item.href)}
                          className={cn(
                            'flex items-center gap-2 px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all',
                            location.pathname === item.href
                              ? 'text-primary bg-primary/5'
                              : 'text-muted-foreground hover:text-foreground hover:pl-4'
                          )}
                        >
                          <AdminIcon className="h-3.5 w-3.5 flex-shrink-0" />
                          {!collapsed && item.label}
                        </Link>
                      );
                    })}
                  </CollapsibleContent>
                </Collapsible>
              )}
            </SidebarSection>
          </div>
        </ScrollArea>

        {/* Footer */}
        <div className="shrink-0 p-3 flex flex-col gap-2 border-t border-border/40">
          <GamificationMiniProfile collapsed={collapsed} />
          <Button
            variant="ghost"
            onClick={handleLogout}
            className={cn(
              'w-full justify-start gap-3 text-muted-foreground hover:bg-red-50 dark:hover:bg-red-950/20 hover:text-red-600 rounded-2xl transition-all duration-300 group',
              collapsed ? 'px-0 justify-center h-12' : 'px-4 py-6'
            )}
          >
            <LogOut className="h-5 w-5 group-hover:-translate-x-1 transition-transform" />
            {!collapsed && (
              <span className="text-xs font-black uppercase tracking-widest">Sair</span>
            )}
          </Button>
        </div>
      </div>
    </>
  );
}
