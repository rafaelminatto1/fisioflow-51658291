import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Users,
  BookOpen,
  Sparkles,
  Award,
  Calendar,
  MessageSquare,
  CheckCircle2,
  AlertCircle,
  Plus,
  ThumbsUp,
  Share2,
  ExternalLink,
  ChevronRight,
  ShieldCheck,
  Flame,
  Clock,
  Send,
  HelpCircle,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { request } from "@/api/v2/base";
import { useAuth } from "@/contexts/AuthContext";

export interface JournalClubSession {
  id: string;
  title: string;
  description?: string;
  article_id?: string;
  doi?: string;
  pmid?: string;
  article_title: string;
  article_authors: string[];
  article_journal?: string;
  article_year?: number;
  pdf_url?: string;
  host_id: string;
  scheduled_date?: string;
  status: "draft" | "open" | "in_discussion" | "concluded" | "archived";
  meeting_link?: string;
  consensus_summary?: string;
  actionable_takeaways?: string[];
  comment_count?: number;
  vote_count?: number;
  created_at: string;
}

export interface JournalClubComment {
  id: string;
  user_id: string;
  user_name: string;
  user_role?: string;
  content: string;
  quote_text?: string;
  clinical_case_context?: string;
  created_at: string;
}

export interface ClinicalGuideline {
  id: string;
  title: string;
  condition: string;
  evidence_level: string;
  recommendation_grade: string;
  practical_takeaways: string[];
  contraindications: string[];
  dosage_parameters: Record<string, any>;
  source_articles: any[];
  approved_by?: string;
  approved_at?: string;
  status: string;
  created_at: string;
}

export function JournalClubView() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [isNewSessionOpen, setIsNewSessionOpen] = useState(false);
  const [commentInput, setCommentInput] = useState("");
  const [caseContextInput, setCaseContextInput] = useState("");
  const [quoteInput, setQuoteInput] = useState("");
  const [selectedVote, setSelectedVote] = useState<string>("adopt");
  const [voteJustification, setVoteJustification] = useState("");

  // Novo formulário de sessão
  const [newTitle, setNewTitle] = useState("");
  const [newArticleTitle, setNewArticleTitle] = useState("");
  const [newDoi, setNewDoi] = useState("");
  const [newPmid, setNewPmid] = useState("");
  const [newJournal, setNewJournal] = useState("");
  const [newYear, setNewYear] = useState<number>(new Date().getFullYear());
  const [newScheduledDate, setNewScheduledDate] = useState("");
  const [newMeetingLink, setNewMeetingLink] = useState("");

  // Fetch Sessions
  const { data: rawSessions = [], isLoading: isLoadingSessions } = useQuery<any>({
    queryKey: ["journal-club-sessions"],
    queryFn: async () => {
      try {
        const res = await request<any>("/api/journal-club/sessions");
        if (Array.isArray(res)) return res;
        if (Array.isArray(res?.data)) return res.data;
        if (Array.isArray(res?.data?.rows)) return res.data.rows;
        return [];
      } catch {
        return [];
      }
    },
  });

  // Fetch Guidelines
  const { data: rawGuidelines = [] } = useQuery<any>({
    queryKey: ["clinical-consensus-guidelines"],
    queryFn: async () => {
      try {
        const res = await request<any>("/api/journal-club/guidelines");
        if (Array.isArray(res)) return res;
        if (Array.isArray(res?.data)) return res.data;
        if (Array.isArray(res?.data?.rows)) return res.data.rows;
        return [];
      } catch {
        return [];
      }
    },
  });

  const sessions: JournalClubSession[] = Array.isArray(rawSessions) ? rawSessions : [];
  const guidelines: ClinicalGuideline[] = Array.isArray(rawGuidelines) ? rawGuidelines : [];

  // Fetch Metrics
  const { data: metrics } = useQuery({
    queryKey: ["journal-club-metrics"],
    queryFn: async () => {
      const res = await request<{ data: any }>("/api/journal-club/metrics");
      return res.data;
    },
  });

  // Fetch Single Session Detail
  const { data: currentSessionDetail, isLoading: isLoadingDetail } = useQuery({
    queryKey: ["journal-club-session", selectedSessionId],
    queryFn: async () => {
      if (!selectedSessionId) return null;
      const res = await request<{ data: JournalClubSession & { comments: JournalClubComment[]; votes: any[] } }>(
        `/api/journal-club/sessions/${selectedSessionId}`
      );
      return res.data;
    },
    enabled: Boolean(selectedSessionId),
  });

  // Create Session Mutation
  const createSessionMutation = useMutation({
    mutationFn: async () => {
      return await request("/api/journal-club/sessions", {
        method: "POST",
        body: JSON.stringify({
          title: newTitle,
          articleTitle: newArticleTitle,
          doi: newDoi || undefined,
          pmid: newPmid || undefined,
          articleJournal: newJournal || undefined,
          articleYear: newYear || undefined,
          scheduledDate: newScheduledDate ? new Date(newScheduledDate).toISOString() : undefined,
          meetingLink: newMeetingLink || undefined,
        }),
      });
    },
    onSuccess: () => {
      toast.success("Sessão de Journal Club criada com sucesso!");
      setIsNewSessionOpen(false);
      queryClient.invalidateQueries({ queryKey: ["journal-club-sessions"] });
      queryClient.invalidateQueries({ queryKey: ["journal-club-metrics"] });
      // Reset form
      setNewTitle("");
      setNewArticleTitle("");
      setNewDoi("");
      setNewPmid("");
    },
    onError: (err: any) => {
      toast.error(err?.message || "Erro ao criar sessão.");
    },
  });

  // Add Comment Mutation
  const addCommentMutation = useMutation({
    mutationFn: async () => {
      if (!selectedSessionId || !commentInput.trim()) return;
      return await request(`/api/journal-club/sessions/${selectedSessionId}/comments`, {
        method: "POST",
        body: JSON.stringify({
          content: commentInput.trim(),
          clinicalCaseContext: caseContextInput.trim() || undefined,
          quoteText: quoteInput.trim() || undefined,
        }),
      });
    },
    onSuccess: () => {
      toast.success("Comentário adicionado à discussão!");
      setCommentInput("");
      setCaseContextInput("");
      setQuoteInput("");
      queryClient.invalidateQueries({ queryKey: ["journal-club-session", selectedSessionId] });
      queryClient.invalidateQueries({ queryKey: ["journal-club-sessions"] });
    },
  });

  // Vote Mutation
  const voteMutation = useMutation({
    mutationFn: async () => {
      if (!selectedSessionId) return;
      return await request(`/api/journal-club/sessions/${selectedSessionId}/vote`, {
        method: "POST",
        body: JSON.stringify({
          vote: selectedVote,
          justification: voteJustification.trim() || undefined,
        }),
      });
    },
    onSuccess: () => {
      toast.success("Voto de consenso computado!");
      setVoteJustification("");
      queryClient.invalidateQueries({ queryKey: ["journal-club-session", selectedSessionId] });
    },
  });

  // Synthesize Consensus Mutation
  const synthesizeMutation = useMutation({
    mutationFn: async () => {
      if (!selectedSessionId) return;
      return await request(`/api/journal-club/sessions/${selectedSessionId}/synthesize-consensus`, {
        method: "POST",
      });
    },
    onSuccess: () => {
      toast.success("Síntese de consenso gerada pela IA!");
      queryClient.invalidateQueries({ queryKey: ["journal-club-session", selectedSessionId] });
      queryClient.invalidateQueries({ queryKey: ["journal-club-sessions"] });
    },
  });

  return (
    <div className="space-y-6">
      {/* Header & Metrics */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Journal Club & Estudo em Equipe
            </h2>
            <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
              <Sparkles className="mr-1 h-3 w-3" /> EBP Hub
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Discussão colaborativa de ensaios clínicos, validação de consensos institucionais e educação continuada.
          </p>
        </div>

        <Button onClick={() => setIsNewSessionOpen(true)} className="gap-2 bg-blue-600 hover:bg-blue-700">
          <Plus className="h-4 w-4" /> Nova Sessão de Estudo
        </Button>
      </div>

      {/* Metrics Banner */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Card className="rounded-xl border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-950">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="rounded-lg bg-blue-500/10 p-2.5 text-blue-600">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase">Sessões Totais</p>
              <p className="text-xl font-bold text-slate-900 dark:text-slate-100">{metrics?.total_sessions ?? 0}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-xl border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-950">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="rounded-lg bg-emerald-500/10 p-2.5 text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase">Estudos Concluídos</p>
              <p className="text-xl font-bold text-slate-900 dark:text-slate-100">{metrics?.completed_sessions ?? 0}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-xl border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-950">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="rounded-lg bg-purple-500/10 p-2.5 text-purple-600">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase">Diretrizes da Clínica</p>
              <p className="text-xl font-bold text-slate-900 dark:text-slate-100">{metrics?.established_guidelines ?? guidelines.length}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-xl border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-950">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="rounded-lg bg-amber-500/10 p-2.5 text-amber-600">
              <Flame className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase">Debates & Ideias</p>
              <p className="text-xl font-bold text-slate-900 dark:text-slate-100">{metrics?.total_comments ?? 0}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Tabs */}
      <Tabs defaultValue="sessions" className="space-y-4">
        <TabsList className="bg-slate-100 dark:bg-slate-900">
          <TabsTrigger value="sessions" className="gap-2">
            <Users className="h-4 w-4" /> Sessões de Estudo ({sessions.length})
          </TabsTrigger>
          <TabsTrigger value="guidelines" className="gap-2">
            <ShieldCheck className="h-4 w-4" /> Diretrizes da Clínica ({guidelines.length})
          </TabsTrigger>
        </TabsList>

        {/* Sessions Tab */}
        <TabsContent value="sessions" className="space-y-4">
          {isLoadingSessions ? (
            <div className="text-center py-12 text-sm text-muted-foreground">Carregando sessões...</div>
          ) : sessions.length === 0 ? (
            <Card className="p-8 text-center border-dashed">
              <BookOpen className="h-10 w-10 mx-auto text-muted-foreground/50 mb-3" />
              <h3 className="font-semibold text-base text-slate-800 dark:text-slate-200">Nenhuma sessão de Journal Club criada</h3>
              <p className="text-sm text-muted-foreground mt-1 mb-4">
                Inicie o primeiro estudo em equipe escolhendo um artigo científico para discussão.
              </p>
              <Button onClick={() => setIsNewSessionOpen(true)} variant="outline">
                Criar Primeira Sessão
              </Button>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {sessions.map((session) => (
                <Card
                  key={session.id}
                  onClick={() => setSelectedSessionId(session.id)}
                  className="cursor-pointer border-slate-200/80 bg-white transition-all hover:border-blue-400 hover:shadow-md dark:border-slate-800 dark:bg-slate-950"
                >
                  <CardContent className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Badge
                          variant="outline"
                          className={`text-[10px] uppercase font-bold ${
                            session.status === "concluded"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-blue-50 text-blue-700 border-blue-200"
                          }`}
                        >
                          {session.status === "concluded" ? "Consenso Concluído" : "Em Discussão"}
                        </Badge>
                        <h4 className="font-bold text-base text-slate-900 dark:text-slate-100 mt-1 line-clamp-1">
                          {session.title}
                        </h4>
                      </div>
                      <ChevronRight className="h-5 w-5 text-muted-foreground shrink-0 mt-1" />
                    </div>

                    <div className="rounded-lg bg-slate-50 p-3 text-xs dark:bg-slate-900">
                      <p className="font-semibold text-slate-800 dark:text-slate-200 line-clamp-2">
                        {session.article_title}
                      </p>
                      <p className="text-muted-foreground mt-1 truncate">
                        {[session.article_journal, session.article_year].filter(Boolean).join(" • ")}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <MessageSquare className="h-3.5 w-3.5 text-blue-500" />
                        {session.comment_count ?? 0} contribuições
                      </span>
                      <span className="flex items-center gap-1">
                        <ThumbsUp className="h-3.5 w-3.5 text-emerald-500" />
                        {session.vote_count ?? 0} votos
                      </span>
                      {session.scheduled_date && (
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 text-amber-500" />
                          {new Date(session.scheduled_date).toLocaleDateString("pt-BR")}
                        </span>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Guidelines Tab */}
        <TabsContent value="guidelines" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {guidelines.map((guideline) => (
              <Card key={guideline.id} className="border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-950">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <Badge className="bg-emerald-500/10 text-emerald-700 border-0">
                      {guideline.recommendation_grade} • {guideline.evidence_level}
                    </Badge>
                    <Badge variant="outline" className="text-[10px]">{guideline.condition}</Badge>
                  </div>
                  <CardTitle className="text-base font-bold mt-2">{guideline.title}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 pt-0 text-xs">
                  {guideline.practical_takeaways?.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="font-bold text-slate-700 dark:text-slate-300">Padrão Ouro da Clínica:</p>
                      <ul className="list-disc pl-4 space-y-1 text-slate-600 dark:text-slate-400">
                        {guideline.practical_takeaways.slice(0, 3).map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {guideline.contraindications?.length > 0 && (
                    <div className="rounded bg-red-50 p-2 text-red-700 dark:bg-red-950/30 dark:text-red-400">
                      <span className="font-bold">Atenção: </span> {guideline.contraindications.join("; ")}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      {/* Detail & Discussion Dialog */}
      <Dialog open={Boolean(selectedSessionId)} onOpenChange={(open) => !open && setSelectedSessionId(null)}>
        <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto">
          {isLoadingDetail || !currentSessionDetail ? (
            <div className="p-8 text-center">Carregando detalhes do estudo...</div>
          ) : (
            <div className="space-y-6">
              <DialogHeader>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="bg-blue-50 text-blue-700">{currentSessionDetail.status}</Badge>
                  {currentSessionDetail.doi && <Badge variant="outline" className="text-[10px]">DOI: {currentSessionDetail.doi}</Badge>}
                </div>
                <DialogTitle className="text-xl font-bold">{currentSessionDetail.title}</DialogTitle>
                <DialogDescription className="text-slate-700 dark:text-slate-300 font-medium">
                  {currentSessionDetail.article_title}
                </DialogDescription>
              </DialogHeader>

              {/* Consensus Summary Banner (If generated) */}
              {currentSessionDetail.consensus_summary && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-2 dark:border-emerald-900/50 dark:bg-emerald-950/30">
                  <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-bold text-sm">
                    <ShieldCheck className="h-4 w-4" /> Consenso Clínico Consolidado
                  </div>
                  <p className="text-xs text-emerald-900 dark:text-emerald-200 leading-relaxed">
                    {currentSessionDetail.consensus_summary}
                  </p>
                  {currentSessionDetail.actionable_takeaways && (
                    <ul className="list-disc pl-4 text-xs text-emerald-800 dark:text-emerald-300 space-y-1">
                      {currentSessionDetail.actionable_takeaways.map((t, i) => (
                        <li key={i}>{t}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {/* Voting Section */}
              <div className="rounded-xl border p-4 bg-slate-50 dark:bg-slate-900 space-y-3">
                <h4 className="text-sm font-bold flex items-center justify-between">
                  <span>Votação de Consenso da Equipe</span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => synthesizeMutation.mutate()}
                    disabled={synthesizeMutation.isPending}
                    className="gap-1.5 text-xs text-purple-700 border-purple-200 bg-purple-50 hover:bg-purple-100"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {synthesizeMutation.isPending ? "Sintetizando..." : "Sintetizar com IA"}
                  </Button>
                </h4>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {[
                    { key: "adopt", label: "Adotar", color: "bg-emerald-600 text-white" },
                    { key: "adopt_with_reservations", label: "Com Ressalvas", color: "bg-amber-600 text-white" },
                    { key: "do_not_adopt", label: "Não Adotar", color: "bg-red-600 text-white" },
                    { key: "need_more_evidence", label: "Mais Evidência", color: "bg-slate-600 text-white" },
                  ].map((opt) => (
                    <Button
                      key={opt.key}
                      size="sm"
                      variant={selectedVote === opt.key ? "default" : "outline"}
                      onClick={() => setSelectedVote(opt.key)}
                      className="text-xs"
                    >
                      {opt.label}
                    </Button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Input
                    placeholder="Justificativa do seu voto (opcional)..."
                    value={voteJustification}
                    onChange={(e) => setVoteJustification(e.target.value)}
                    className="text-xs"
                  />
                  <Button size="sm" onClick={() => voteMutation.mutate()} disabled={voteMutation.isPending}>
                    Votar
                  </Button>
                </div>
              </div>

              {/* Discussion Feed */}
              <div className="space-y-3">
                <h4 className="text-sm font-bold flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-blue-500" />
                  Discussão & Casos Clínicos ({currentSessionDetail.comments?.length || 0})
                </h4>

                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {currentSessionDetail.comments?.map((comment) => (
                    <div key={comment.id} className="rounded-lg border bg-white p-3 space-y-1 text-xs dark:bg-slate-950">
                      <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                        <span className="font-bold text-slate-800 dark:text-slate-200">{comment.user_name}</span>
                        <span>{new Date(comment.created_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</span>
                      </div>
                      {comment.quote_text && (
                        <p className="border-l-2 border-blue-400 pl-2 text-[11px] italic text-muted-foreground">
                          "{comment.quote_text}"
                        </p>
                      )}
                      <p className="text-slate-700 dark:text-slate-300">{comment.content}</p>
                      {comment.clinical_case_context && (
                        <div className="rounded bg-blue-50/80 p-1.5 text-[11px] text-blue-800 dark:bg-blue-950/40 dark:text-blue-300">
                          <span className="font-bold">Caso Clínico:</span> {comment.clinical_case_context}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Comment Input */}
                <div className="space-y-2 pt-2 border-t">
                  <Textarea
                    placeholder="Escreva sua reflexão clínica ou dúvida sobre o estudo..."
                    value={commentInput}
                    onChange={(e) => setCommentInput(e.target.value)}
                    rows={2}
                    className="text-xs"
                  />
                  <div className="flex gap-2">
                    <Input
                      placeholder="Relacione a um caso clínico da clínica (opcional)..."
                      value={caseContextInput}
                      onChange={(e) => setCaseContextInput(e.target.value)}
                      className="text-xs"
                    />
                    <Button
                      size="sm"
                      onClick={() => addCommentMutation.mutate()}
                      disabled={!commentInput.trim() || addCommentMutation.isPending}
                      className="gap-1 bg-blue-600 text-xs"
                    >
                      <Send className="h-3 w-3" /> Enviar
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* New Session Dialog */}
      <Dialog open={isNewSessionOpen} onOpenChange={setIsNewSessionOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Criar Sessão de Journal Club</DialogTitle>
            <DialogDescription>
              Cadastre um novo artigo para estudo e discussão com a equipe de fisioterapia.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2 text-xs">
            <div>
              <Label className="text-xs">Título da Sessão *</Label>
              <Input
                placeholder="Ex: Estudo #15 - Tendinopatia de Aquiles e Carga Pesada"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="mt-1 text-xs"
              />
            </div>

            <div>
              <Label className="text-xs">Título do Artigo Científico *</Label>
              <Input
                placeholder="Ex: Heavy Slow Resistance Versus Eccentric Training in Achilles Tendinopathy"
                value={newArticleTitle}
                onChange={(e) => setNewArticleTitle(e.target.value)}
                className="mt-1 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-xs">DOI (Opcional)</Label>
                <Input
                  placeholder="10.1177/..."
                  value={newDoi}
                  onChange={(e) => setNewDoi(e.target.value)}
                  className="mt-1 text-xs"
                />
              </div>
              <div>
                <Label className="text-xs">PMID (Opcional)</Label>
                <Input
                  placeholder="34567890"
                  value={newPmid}
                  onChange={(e) => setNewPmid(e.target.value)}
                  className="mt-1 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-xs">Periódico / Journal</Label>
                <Input
                  placeholder="BJSM, JOSPT, etc."
                  value={newJournal}
                  onChange={(e) => setNewJournal(e.target.value)}
                  className="mt-1 text-xs"
                />
              </div>
              <div>
                <Label className="text-xs">Ano</Label>
                <Input
                  type="number"
                  value={newYear}
                  onChange={(e) => setNewYear(Number(e.target.value))}
                  className="mt-1 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-xs">Data do Encontro (Opcional)</Label>
                <Input
                  type="datetime-local"
                  value={newScheduledDate}
                  onChange={(e) => setNewScheduledDate(e.target.value)}
                  className="mt-1 text-xs"
                />
              </div>
              <div>
                <Label className="text-xs">Link da Reunião / Telemedicina</Label>
                <Input
                  placeholder="https://meet..."
                  value={newMeetingLink}
                  onChange={(e) => setNewMeetingLink(e.target.value)}
                  className="mt-1 text-xs"
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsNewSessionOpen(false)}>Cancelar</Button>
            <Button
              onClick={() => createSessionMutation.mutate()}
              disabled={!newTitle || !newArticleTitle || createSessionMutation.isPending}
              className="bg-blue-600"
            >
              {createSessionMutation.isPending ? "Criando..." : "Criar Sessão"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
