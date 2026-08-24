import { lazy, Suspense, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  BarChart3,
  BookOpen,
  Brain,
  Lock,
  MessageSquare,
  Settings,
  Stethoscope,
  Zap,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { PageLayout, PageContainer, PageHeader } from "@/components/layout/PageLayout";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import {
  IntelligenceTabId,
  useIntelligencePermissions,
} from "@/lib/permissions/intelligencePermissions";
import { IntelligencePermissionsModal } from "@/components/intelligence/IntelligencePermissionsModal";

const SmartDashboardContent = lazy(() =>
  import("./SmartDashboard").then((module) => ({ default: module.SmartDashboardContent })),
);
const BrainDashboardContent = lazy(() =>
  import("./ai/BrainDashboardPage").then((module) => ({ default: module.BrainDashboardPage })),
);
const AdvancedAnalyticsContent = lazy(() =>
  import("./AdvancedAnalytics").then((module) => ({ default: module.AdvancedAnalyticsContent })),
);
const IAStudioWorkspace = lazy(() =>
  import("./IAStudio").then((module) => ({ default: module.IAStudioWorkspace })),
);
const AIAnalyticsHubContent = lazy(() =>
  import("./AIHub").then((module) => ({ default: module.AIAnalyticsHubContent })),
);
const CopilotChatContent = lazy(() =>
  import("./copilot/CopilotChatPage").then((module) => ({ default: module.default })),
);
const KnowledgeAskContent = lazy(() =>
  import("./knowledge/KnowledgeAsk").then((module) => ({ default: module.default })),
);

type ExtendedTabId = IntelligenceTabId | "overview";

const LEGACY_TAB_MAP: Record<string, ExtendedTabId> = {
  overview: "overview",
  clinica: "overview",
  analytics: "analytics",
  analise: "analytics",
  copilot: "copilot",
  copiloto: "copilot",
  ai: "copilot",
  assistant: "copilot",
  knowledge: "knowledge",
  conhecimento: "knowledge",
  studio: "studio",
  brain: "studio",
};

const ALL_HUB_TABS: Array<{
  value: ExtendedTabId;
  label: string;
  description: string;
  icon: typeof Brain;
  badge?: string;
  adminOnly?: boolean;
}> = [
  {
    value: "overview",
    label: "Visão Geral",
    description: "Agenda, retenção, alertas e indicadores operacionais.",
    icon: Stethoscope,
  },
  {
    value: "analytics",
    label: "Analytics & Negócio",
    description: "BI clínico, financeiro, no-show e saúde de negócio (Restrito).",
    icon: BarChart3,
    badge: "ADMIN",
    adminOnly: true,
  },
  {
    value: "copilot",
    label: "Copiloto Clínico",
    description: "Chat e suporte à decisão clínica em tempo real.",
    icon: MessageSquare,
    badge: "AI CHAT",
  },
  {
    value: "knowledge",
    label: "Conhecimento & Pesquisa",
    description: "RAG da clínica + Literatura científica PubMed / Crossref.",
    icon: BookOpen,
    badge: "PUBMED",
  },
  {
    value: "studio",
    label: "Studio IA & Fisio Brain",
    description: "Scribe de áudio, evoluções SOAP, biomecânica e prontuários.",
    icon: Zap,
    badge: "PRO",
  },
];

function normalizeTab(value: string | null): ExtendedTabId {
  return value ? (LEGACY_TAB_MAP[value] ?? "overview") : "overview";
}

function IntelligenceContentSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: 4 }).map((_, index) => (
        <div
          key={index}
          className="h-36 animate-pulse rounded-2xl border border-border/60 bg-muted/40"
        />
      ))}
      <div className="h-80 animate-pulse rounded-2xl border border-border/60 bg-muted/40 md:col-span-2 xl:col-span-4" />
    </div>
  );
}

function IntelligenceTabBar({
  activeTab,
  onSelectTab,
  allowedTabIds,
}: {
  activeTab: ExtendedTabId;
  onSelectTab: (tab: ExtendedTabId) => void;
  allowedTabIds: ExtendedTabId[];
}) {
  return (
    <div className="w-full overflow-x-auto pb-1">
      <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-muted/60 border border-border/80 w-fit min-w-full sm:min-w-0">
        {ALL_HUB_TABS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.value;
          const isAllowed = allowedTabIds.includes(item.value);

          return (
            <button
              key={item.value}
              type="button"
              disabled={!isAllowed}
              onClick={() => isAllowed && onSelectTab(item.value)}
              className={cn(
                "flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap",
                !isAllowed
                  ? "opacity-50 cursor-not-allowed text-muted-foreground"
                  : active
                  ? "bg-background text-foreground shadow-sm border border-border/60"
                  : "text-muted-foreground hover:text-foreground hover:bg-background/50",
              )}
            >
              <Icon className={cn("h-4 w-4", active ? "text-primary" : "text-muted-foreground")} />
              <span>{item.label}</span>
              {!isAllowed ? (
                <Lock className="h-3 w-3 text-amber-500 ml-0.5" />
              ) : item.badge ? (
                <Badge
                  variant="secondary"
                  className={cn(
                    "text-[9px] font-black uppercase px-1.5 py-0 h-4 border-0 tracking-wider",
                    active
                      ? "bg-primary/10 text-primary"
                      : "bg-muted text-muted-foreground",
                  )}
                >
                  {item.badge}
                </Badge>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function IntelligenceHub() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { profile } = useAuth();
  const role = profile?.role;
  const isAdmin = role === "admin";

  const { isTabAllowed } = useIntelligencePermissions(role);
  const [permissionsModalOpen, setPermissionsModalOpen] = useState(false);

  const allowedTabIds = useMemo<ExtendedTabId[]>(() => {
    const list: ExtendedTabId[] = ["overview"];
    if (isTabAllowed("analytics")) list.push("analytics");
    if (isTabAllowed("copilot")) list.push("copilot");
    if (isTabAllowed("knowledge")) list.push("knowledge");
    if (isTabAllowed("studio")) list.push("studio");
    return list;
  }, [isTabAllowed]);

  const rawTab = searchParams.get("tab");
  const tab = useMemo(() => {
    const normalized = normalizeTab(rawTab);
    return allowedTabIds.includes(normalized) ? normalized : "overview";
  }, [rawTab, allowedTabIds]);

  const handleTabChange = (value: string) => {
    const nextTab = normalizeTab(value);
    if (!allowedTabIds.includes(nextTab)) return;

    setSearchParams(
      (currentParams) => {
        const nextParams = new URLSearchParams(currentParams);
        nextParams.set("tab", nextTab);
        return nextParams;
      },
      { replace: true },
    );
  };

  const actions = (
    <div className="flex flex-wrap items-center gap-2">
      {isAdmin && (
        <Button
          variant="outline"
          size="sm"
          className="h-8 rounded-xl text-xs font-bold gap-1.5 border-teal-500/30 hover:bg-teal-500/10 text-teal-700 dark:text-teal-300"
          onClick={() => setPermissionsModalOpen(true)}
        >
          <Settings className="h-3.5 w-3.5" />
          Gerenciar Permissões
        </Button>
      )}
    </div>
  );

  return (
    <PageLayout fullWidth showFooter={tab !== "copilot"}>
      <PageContainer maxWidth="full" className="space-y-4">
        <PageHeader
          title="Central de IA & Inteligência Clínica"
          subtitle="Copiloto clínico, base científica PubMed, estúdio de evoluções e analytics consolidado."
          icon={Brain}
          actions={actions}
        />

        <Tabs value={tab} onValueChange={handleTabChange} className="space-y-4">
          <IntelligenceTabBar
            activeTab={tab}
            onSelectTab={handleTabChange}
            allowedTabIds={allowedTabIds}
          />

          {/* Aba 1: Visão Geral */}
          <TabsContent value="overview" className="m-0 outline-none">
            <Suspense fallback={<IntelligenceContentSkeleton />}>
              <SmartDashboardContent />
            </Suspense>
          </TabsContent>

          {/* Aba 2: Analytics & Negócio (Restrito por RBAC) */}
          {allowedTabIds.includes("analytics") && (
            <TabsContent value="analytics" className="m-0 space-y-6 outline-none">
              <section className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm md:p-6">
                <div className="mb-5 flex flex-col gap-1">
                  <Badge variant="outline" className="w-fit mb-1 border-blue-500/30 text-blue-700 bg-blue-500/10 dark:text-blue-300 font-bold">
                    🔒 Restrito ao Perfil Administrador
                  </Badge>
                  <h2 className="text-xl font-black tracking-tight text-foreground">
                    BI Executivo & Indicadores de Performance
                  </h2>
                  <p className="text-sm font-medium text-muted-foreground">
                    Retenção de pacientes, no-show, saúde financeira e previsões de faturamento da clínica.
                  </p>
                </div>
                <Suspense fallback={<IntelligenceContentSkeleton />}>
                  <AIAnalyticsHubContent embedded />
                </Suspense>
              </section>
              <Suspense fallback={<IntelligenceContentSkeleton />}>
                <AdvancedAnalyticsContent />
              </Suspense>
            </TabsContent>
          )}

          {/* Aba 3: Copiloto Clínico */}
          {allowedTabIds.includes("copilot") && (
            <TabsContent value="copilot" className="m-0 min-h-[75vh] rounded-2xl border overflow-hidden bg-card outline-none">
              <Suspense fallback={<IntelligenceContentSkeleton />}>
                <CopilotChatContent />
              </Suspense>
            </TabsContent>
          )}

          {/* Aba 4: Conhecimento & Literatura Científica */}
          {allowedTabIds.includes("knowledge") && (
            <TabsContent value="knowledge" className="m-0 min-h-[75vh] rounded-2xl border p-4 bg-card outline-none">
              <Suspense fallback={<IntelligenceContentSkeleton />}>
                <KnowledgeAskContent />
              </Suspense>
            </TabsContent>
          )}

          {/* Aba 5: Studio IA & Fisio Brain */}
          {allowedTabIds.includes("studio") && (
            <TabsContent value="studio" className="m-0 space-y-6 outline-none">
              <section className="rounded-2xl border bg-slate-50 p-4 dark:bg-slate-950 md:p-6">
                <Suspense fallback={<IntelligenceContentSkeleton />}>
                  <IAStudioWorkspace embedded />
                </Suspense>
              </section>
              <section className="rounded-2xl border bg-card p-4 md:p-6">
                <Suspense fallback={<IntelligenceContentSkeleton />}>
                  <BrainDashboardContent />
                </Suspense>
              </section>
            </TabsContent>
          )}
        </Tabs>

        {/* Modal de Gerenciamento de Permissões (Exclusivo Admin) */}
        {isAdmin && (
          <IntelligencePermissionsModal
            open={permissionsModalOpen}
            onOpenChange={setPermissionsModalOpen}
          />
        )}
      </PageContainer>
    </PageLayout>
  );
}
