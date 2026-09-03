import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import {
  AtSign,
  BookOpen,
  Download,
  LayoutTemplate,
  MessageSquarePlus,
  Paperclip,
  Sparkles,
  UsersRound,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import {
  NoteEditor,
  NotesHome,
  type NoteEditorViewModel,
  type NoteKind,
  type NotesHomeViewModel,
} from '@/features/notes';
import type { MentionableEntity, NoteMentionRecord, NoteRecord, NoteRevisionRecord } from '@/api/v2/notes';
import {
  useCreateNote,
  useCreateNoteComment,
  useCreateNoteMention,
  useCreateNoteTask,
  useDeleteNoteAttachment,
  useGrantNotePermission,
  useNoteAttachments,
  useNoteBacklinks,
  useNoteComments,
  useNoteFavoriteIds,
  useNoteTasks,
  useRevokeNotePermission,
  useToggleNoteFavorite,
  useUpdateNote,
  useUpdateNoteCommentStatus,
  useUploadNoteAttachment,
  useWorkerNote,
  useWorkerNotes,
} from '@/hooks/useWorkerNotes';
import { notesApi } from '@/api/v2/notes';
import { toast } from 'sonner';
import { useUsers } from '@/hooks/useUsers';
import { Button } from '@/components/ui/button';
import type { NotesCollaborationStatus } from '@/components/notes/NotesRichTextEditor';
import { showFeature } from '@/lib/featureFlags/envFlags';
import type { MentionSuggestionItem } from '@/components/ui/mention-suggestion';

import { AttachmentsNoteDialog } from '@/features/notes/components/AttachmentsNoteDialog';
import { ShareNoteDialog } from '@/features/notes/components/ShareNoteDialog';
import { MentionNoteDialog } from '@/features/notes/components/MentionNoteDialog';
import { CommentsNoteDialog } from '@/features/notes/components/CommentsNoteDialog';
import { HistoryNoteDialog } from '@/features/notes/components/HistoryNoteDialog';
import { PatientPortalDialog } from '@/features/notes/components/PatientPortalDialog';
import { StarterTemplatesDialog, type StarterTemplateItem } from '@/features/notes/components/StarterTemplatesDialog';
import { AiSummaryDialog } from '@/features/notes/components/AiSummaryDialog';

const NotesRichTextEditor = lazy(() =>
  import('@/components/notes/NotesRichTextEditor').then((m) => ({
    default: m.NotesRichTextEditor,
  }))
);

const kindByType: Record<NoteRecord['type'], NoteKind> = {
  personal: 'private',
  team: 'team',
  patient_context: 'clinical-context',
  appointment: 'clinical-context',
  meeting: 'meeting',
  clinical_protocol: 'knowledge',
  operational: 'operational',
  template: 'knowledge',
};

function visibility(note: NoteRecord): 'private' | 'restricted' | 'team' | 'organization' {
  if (note.classification === 'clinical' || note.sensitivity === 'restricted') return 'restricted';
  if (note.classification === 'team') return 'team';
  return 'private';
}

function toHomeModel(
  notes: NoteRecord[],
  favoriteIds: Set<string>,
  activeFilter: NotesHomeViewModel['activeFilter'] = 'all',
  currentUserId?: string,
  allNotes: NoteRecord[] = notes,
  activeSpaceId?: string
): NotesHomeViewModel {
  return {
    workspaceName: 'FisioFlow',
    activeFilter,
    spaces: [
      {
        id: 'mine',
        name: 'Minhas notas',
        // `count` e o campo que NotesHome le; `noteCount` nao existe em
        // NotesSpace, entao os tres contadores nunca chegaram a aparecer.
        // E o dono da nota e `ownerId` -- `authorId` nao existe em NoteRecord,
        // entao esta comparacao era sempre falsa e o numero, sempre zero.
        count: allNotes.filter((note) => note.ownerId === currentUserId).length,
      },
      {
        id: 'team',
        name: 'Espaço da equipe',
        count: allNotes.filter((note) => note.classification === 'team').length,
      },
      {
        id: 'clinical',
        name: 'Notas clínicas',
        count: allNotes.filter((note) => Boolean(note.patientId)).length,
      },
    ],
    notes: notes.map((note) => ({
      id: note.id,
      title: note.title,
      preview: note.contentText?.slice(0, 160) || 'Sem conteúdo adicional.',
      updatedAt: note.updatedAt,
      authorName: note.authorName || 'Membro da equipe',
      kind: kindByType[note.type] || 'private',
      patientName: note.patientName,
      patientId: note.patientId,
      isFavorite: favoriteIds.has(note.id),
      visibility: visibility(note),
      spaceId: note.patientId ? 'clinical' : note.classification === 'team' ? 'team' : 'mine',
    })),
    filterCounts: {
      all: allNotes.length,
      recent: allNotes.slice(0, 8).length,
      shared: allNotes.filter((note) => note.isShared).length,
      favorites: allNotes.filter((note) => favoriteIds.has(note.id)).length,
      patient: allNotes.filter((note) => Boolean(note.patientId)).length,
      templates: allNotes.filter((note) => note.type === 'template' || note.type === 'clinical_protocol').length,
      archived: allNotes.filter((note) => note.status === 'archived').length,
    },
    activeSpaceId,
  };
}

function toEditorModel(
  note: NoteRecord,
  extras?: {
    taskData?: Array<{ id: string; title: string; status: string; dueAt?: string | null }>;
    commentCount?: number;
    backlinkData?: Array<{ id: string; title: string; description?: string }>;
  }
): NoteEditorViewModel {
  return {
    id: note.id,
    title: note.title,
    emoji: '📝',
    kind: kindByType[note.type] || 'private',
    visibility: visibility(note),
    breadcrumbs: [note.patientName || (note.classification === 'team' ? 'Equipe' : 'Minhas notas'), note.title],
    lastModifiedLabel: `Atualizada em ${new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(note.updatedAt))}`,
    savedLabel: 'Salvamento automático ativo',
    author: {
      name: note.authorName || 'Membro da equipe',
      role: note.authorRole || 'Profissional',
      initials: (note.authorName || 'FF').slice(0, 2).toUpperCase(),
    },
    patient: note.patientId
      ? {
          id: note.patientId,
          name: note.patientName || 'Paciente',
          genderAgeLabel: 'Paciente vinculado',
        }
      : undefined,
    tasks: (extras?.taskData ?? []).map((task) => ({
      id: task.id,
      title: task.title,
      status: task.status === 'done' ? 'done' : task.status === 'in_progress' ? 'in-progress' : 'todo',
      dueLabel: task.dueAt
        ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' }).format(new Date(task.dueAt))
        : undefined,
    })),
    commentCount: extras?.commentCount ?? 0,
    backlinks: (extras?.backlinkData ?? []).map((item) => ({
      id: item.id,
      title: item.title,
      description: item.description,
    })),
    blocks: [],
  };
}

export default function NotesPage() {
  const { user } = useAuth();
  const { noteId } = useParams<{ noteId: string }>();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [activeSpaceId, setActiveSpaceId] = useState<string | undefined>();
  const [currentFilter, setCurrentFilter] = useState<NotesHomeViewModel['activeFilter']>('all');
  const [semanticQuery, setSemanticQuery] = useState('');
  const [title, setTitle] = useState('');
  const [contentSaveStatus, setContentSaveStatus] = useState<'saved' | 'saving' | 'unsaved'>('saved');
  const [collaborationStatus, setCollaborationStatus] = useState<NotesCollaborationStatus>('connecting');

  // Dialog States
  const [attachmentsOpen, setAttachmentsOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [mentionOpen, setMentionOpen] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [portalOpen, setPortalOpen] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [portalLoading, setPortalLoading] = useState(false);

  // Mention State
  const [mentionSearch, setMentionSearch] = useState('');
  const [mentionType, setMentionType] = useState<NoteMentionRecord['mentionType']>('patient');

  const patientId = searchParams.get('patientId') || undefined;
  const list = useWorkerNotes({
    patientId: patientId || undefined,
    filter: currentFilter === 'all' ? undefined : (currentFilter as any),
    q: semanticQuery || undefined,
  });

  const favorites = useNoteFavoriteIds();
  const detail = useWorkerNote(noteId);
  const noteTasks = useNoteTasks(noteId);
  const noteComments = useNoteComments(noteId, { enabled: commentsOpen || Boolean(noteId) });
  const noteBacklinks = useNoteBacklinks(noteId, { enabled: Boolean(noteId) });

  const attachments = useNoteAttachments(noteId, { enabled: attachmentsOpen || Boolean(noteId) });
  const uploadAttachment = useUploadNoteAttachment();
  const deleteAttachment = useDeleteNoteAttachment();

  const { users = [] } = useUsers();
  const notePermissions = useQuery({
    queryKey: ['worker-notes', 'permissions', noteId],
    queryFn: () => (noteId ? notesApi.listPermissions(noteId) : Promise.resolve([])),
    enabled: shareOpen && Boolean(noteId),
  });
  const grantPermission = useGrantNotePermission();
  const revokePermission = useRevokeNotePermission();

  const noteRevisions = useQuery({
    queryKey: ['worker-notes', 'revisions', noteId],
    queryFn: () => (noteId ? notesApi.listRevisions(noteId) : Promise.resolve([])),
    enabled: historyOpen && Boolean(noteId),
  });

  const portalPublications = useQuery({
    queryKey: ['worker-notes', 'portal-publications', noteId],
    queryFn: () => (noteId ? notesApi.listPortalPublications(noteId) : Promise.resolve([])),
    enabled: portalOpen && Boolean(noteId),
  });

  const mentionMatches = useQuery({
    queryKey: ['worker-notes', 'mentions-search', mentionType, mentionSearch],
    queryFn: () =>
      mentionSearch.trim().length >= 2
        ? notesApi.listMentionables({ type: mentionType, q: mentionSearch.trim() })
        : Promise.resolve({ data: [] }),
    enabled: mentionOpen && mentionSearch.trim().length >= 2,
    staleTime: 30_000,
  });

  const allMentionablesQuery = useQuery({
    queryKey: ['worker-notes', 'all-mentionables'],
    queryFn: () => notesApi.listMentionables({}),
    staleTime: 60_000,
  });

  const mentionItems = useMemo<MentionSuggestionItem[]>(() => {
    const raw = allMentionablesQuery.data?.data ?? [];
    return raw.map((item) => ({
      id: item.id,
      label: item.label,
      subtitle: item.subtitle,
      type: item.type,
    }));
  }, [allMentionablesQuery.data?.data]);

  const onInlineMentionSelected = useCallback(
    (item: MentionSuggestionItem) => {
      if (!noteId) return;
      notesApi
        .createMention(noteId, {
          mentionType: item.type as NoteMentionRecord['mentionType'],
          targetId: item.id,
          displayText: item.label,
        })
        .catch(() => undefined);
    },
    [noteId]
  );

  const create = useCreateNote();
  const update = useUpdateNote();
  const toggleFavorite = useToggleNoteFavorite();
  const createComment = useCreateNoteComment();
  const updateCommentStatus = useUpdateNoteCommentStatus();
  const createTask = useCreateNoteTask();
  const createMention = useCreateNoteMention();

  useEffect(() => {
    if (detail.data?.title) setTitle(detail.data.title);
  }, [detail.data?.title]);

  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handleTitleChange = useCallback(
    (nextTitle: string) => {
      setTitle(nextTitle);
      if (!noteId) return;
      setContentSaveStatus('saving');
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => {
        update.mutate(
          { noteId, data: { title: nextTitle } },
          {
            onSuccess: () => setContentSaveStatus('saved'),
            onError: () => setContentSaveStatus('unsaved'),
          }
        );
      }, 700);
    },
    [noteId, update]
  );

  const handleContentHtmlChange = useCallback(
    (html: string) => {
      if (!noteId) return;
      setContentSaveStatus('saving');
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => {
        update.mutate(
          { noteId, data: { contentHtml: html } },
          {
            onSuccess: () => setContentSaveStatus('saved'),
            onError: () => setContentSaveStatus('unsaved'),
          }
        );
      }, 900);
    },
    [noteId, update]
  );

  const createNote = (template?: StarterTemplateItem) => {
    create.mutate(
      {
        title: template ? template.title : 'Nova nota',
        type: 'personal',
        classification: 'private',
        patientId: template?.requiresPatient ? patientId : undefined,
        contentHtml: template ? template.content : undefined,
      },
      {
        onSuccess: (created) => {
          toast.success('Nota criada');
          navigate(`/notes/${created.id}`, { state: location.state });
        },
      }
    );
  };

  const handleReturnToSystem = useCallback(() => {
    if (noteId) {
      navigate('/notes', { state: location.state });
      return;
    }
    const state = location.state as { returnTo?: string } | undefined;
    if (state?.returnTo) {
      navigate(state.returnTo);
      return;
    }
    navigate('/agenda');
  }, [location.state, navigate, noteId]);

  const favoriteSet = useMemo(() => new Set(favorites.data || []), [favorites.data]);
  const homeModel = useMemo(
    () =>
      toHomeModel(
        list.data || [],
        favoriteSet,
        currentFilter,
        user?.uid,
        list.data || [],
        activeSpaceId
      ),
    [list.data, favoriteSet, currentFilter, user?.uid, activeSpaceId]
  );

  const exportNote = async () => {
    if (!detail.data) return;
    try {
      const blob = await notesApi.exportPdf(detail.data.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${detail.data.title.replace(/[^a-zA-Z0-9_-]/g, '_') || 'nota'}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      window.print();
    }
  };

  const summarizeWithAi = async () => {
    if (!detail.data) return;
    setAiLoading(true);
    try {
      const summary = await notesApi.summarize(detail.data.id);
      setAiSummary(summary);
    } catch (error) {
      toast.error(`Não foi possível resumir: ${(error as Error).message}`);
    } finally {
      setAiLoading(false);
    }
  };

  const restoreRevision = async (revision: NoteRevisionRecord) => {
    if (
      !detail.data ||
      !window.confirm(
        `Restaurar a versão ${revision.versionNumber}? As sessões colaborativas serão sincronizadas antes da próxima edição.`
      )
    )
      return;
    try {
      await notesApi.restoreRevision(detail.data.id, revision.id);
      toast.success('Versão restaurada');
      window.location.reload();
    } catch (error) {
      toast.error(`Não foi possível restaurar: ${(error as Error).message}`);
    }
  };

  if (noteId) {
    if (detail.isLoading && !detail.data) return <LoadingState label="Abrindo nota…" />;
    if (!detail.data) return <LoadingState label="Não foi possível encontrar esta nota." />;
    return (
      <>
        <div className="flex min-h-[calc(100vh-4rem)] min-w-0 flex-col overflow-hidden bg-background lg:flex-row">
          {/* Responsive Sidebar: hidden on mobile/tablet when editing a note, visible on desktop */}
          <aside className="hidden h-[calc(100vh-4rem)] w-[240px] shrink-0 border-r border-border bg-card lg:block xl:w-[260px]">
            <NotesHome
              compact
              selectedNoteId={noteId}
              viewModel={homeModel}
              onCreateNote={() => createNote()}
              onReturnToSystem={handleReturnToSystem}
              onChangeFilter={(filter) => {
                setCurrentFilter(filter);
                setActiveSpaceId(undefined);
              }}
              onSearch={setSemanticQuery}
              onSelectNote={(id) => navigate(`/notes/${id}`, { state: location.state })}
              onSelectSpace={setActiveSpaceId}
              onToggleFavorite={(id) =>
                toggleFavorite.mutate({ noteId: id, favorite: !favorites.data?.includes(id) })
              }
            />
          </aside>
          <main className="min-h-0 min-w-0 flex-1">
            <NoteEditor
              viewModel={{
                ...toEditorModel(detail.data, {
                  taskData: noteTasks.data,
                  commentCount: noteComments.data?.length ?? 0,
                  backlinkData: noteBacklinks.data,
                }),
                title,
                savedLabel: 'Salvamento automático ativo',
                editorContent: (
                  <Suspense
                    fallback={
                      <div className="min-h-[22rem] animate-pulse rounded-xl border border-border bg-muted/20 p-6">
                        <div className="h-4 w-1/4 rounded bg-muted" />
                        <div className="mt-4 space-y-2.5">
                          <div className="h-3.5 w-full rounded bg-muted/60" />
                          <div className="h-3.5 w-5/6 rounded bg-muted/60" />
                          <div className="h-3.5 w-4/6 rounded bg-muted/60" />
                        </div>
                      </div>
                    }
                  >
                    <NotesRichTextEditor
                      contentHtml={
                        detail.data.contentHtml ??
                        (detail.data.contentText ? `<p>${detail.data.contentText}</p>` : '')
                      }
                      onContentHtmlChange={handleContentHtmlChange}
                      collaborationId={detail.data.id}
                      collaborationPath={`/api/notes/${detail.data.id}/collaboration`}
                      collaborationTicketPath={`/api/notes/${detail.data.id}/collaboration-ticket`}
                      offlinePersistence={
                        showFeature('notes_offline') &&
                        !detail.data.patientId &&
                        detail.data.sensitivity === 'internal'
                      }
                      offlinePersistenceKey={
                        showFeature('notes_offline') && user?.uid && detail.data
                          ? `notes:${user.uid}:${user.organizationId ?? 'unknown'}:${detail.data.id}`
                          : undefined
                      }
                      collaboratorName="Membro da equipe"
                      collaborationStatus={collaborationStatus}
                      saveStatus={
                        collaborationStatus === 'disconnected' && contentSaveStatus === 'saved'
                          ? 'unsaved'
                          : contentSaveStatus
                      }
                      onCollaborationStatusChange={(status) => setCollaborationStatus(status)}
                      mentionItems={mentionItems}
                      onMentionSelected={onInlineMentionSelected}
                    />
                  </Suspense>
                ),
              }}
              sidebarActions={
                <>
                  <Button variant="outline" size="sm" onClick={() => setMentionOpen(true)}>
                    <AtSign className="mr-2 size-4" />
                    Mencionar
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setAttachmentsOpen(true)}>
                    <Paperclip className="mr-2 size-4" />
                    Anexos{attachments.data?.length ? ` (${attachments.data.length})` : ''}
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setCommentsOpen(true)}>
                    <MessageSquarePlus className="mr-2 size-4" />
                    Comentar
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => void exportNote()}>
                    <Download className="mr-2 size-4" />
                    Exportar
                  </Button>
                  {detail.data.patientId ? (
                    <Button
                      variant="outline"
                      size="sm"
                      className="col-span-2"
                      onClick={() => setPortalOpen(true)}
                    >
                      <UsersRound className="mr-2 size-4" />
                      Portal do paciente
                    </Button>
                  ) : null}
                  {!detail.data.patientId &&
                  detail.data.classification !== 'clinical' &&
                  detail.data.sensitivity === 'internal' ? (
                    <Button
                      variant="outline"
                      size="sm"
                      className="col-span-2"
                      onClick={() => void summarizeWithAi()}
                      disabled={aiLoading}
                    >
                      <Sparkles className="mr-2 size-4" />
                      {aiLoading ? 'Resumindo…' : 'Resumo IA'}
                    </Button>
                  ) : null}
                </>
              }
              onTitleChange={handleTitleChange}
              onReturnToSystem={handleReturnToSystem}
              onOpenPatient={(pId) => navigate(`/patients/${pId}`)}
              onOpenTask={() => navigate('/boards')}
              onOpenBacklink={() => undefined}
              onOpenHistory={() => setHistoryOpen(true)}
              onOpenComments={() => setCommentsOpen(true)}
              onShare={() => setShareOpen(true)}
              onCreateTask={(newTaskTitle) => {
                if (!detail.data) return;
                createTask.mutate({
                  noteId: detail.data.id,
                  data: {
                    title: newTaskTitle,
                    priority: 'medium',
                  },
                });
              }}
              onToggleTask={() => undefined}
              onInsert={(command, file) =>
                command === 'mention'
                  ? setMentionOpen(true)
                  : command === 'attachment' && file && detail.data
                    ? uploadAttachment.mutate(
                        { noteId: detail.data.id, file },
                        { onSuccess: () => setAttachmentsOpen(true) }
                      )
                    : undefined
              }
            />
          </main>
        </div>

        <AttachmentsNoteDialog
          open={attachmentsOpen}
          onOpenChange={setAttachmentsOpen}
          attachments={attachments.data}
          isDeleting={deleteAttachment.isPending}
          onUploadFile={(file) => detail.data && uploadAttachment.mutate({ noteId: detail.data.id, file })}
          onDownloadFile={async (attachment) => {
            if (!detail.data) return;
            const blob = await notesApi.downloadAttachment(detail.data.id, attachment.id);
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = attachment.originalName;
            a.click();
            URL.revokeObjectURL(url);
          }}
          onDeleteFile={(attachmentId) =>
            detail.data && deleteAttachment.mutate({ noteId: detail.data.id, attachmentId })
          }
        />

        <ShareNoteDialog
          open={shareOpen}
          onOpenChange={setShareOpen}
          isClinical={detail.data.classification === 'clinical'}
          users={users}
          permissions={notePermissions.data}
          isGranting={grantPermission.isPending}
          isRevoking={revokePermission.isPending}
          onGrantPermission={({ subjectType, subjectId, accessRole }) => {
            if (!detail.data) return;
            grantPermission.mutate({
              noteId: detail.data.id,
              data: {
                subjectType,
                subjectId,
                accessRole,
              },
            });
          }}
          onRevokePermission={(permissionId) => {
            if (!detail.data) return;
            revokePermission.mutate({ noteId: detail.data.id, permissionId });
          }}
        />

        <MentionNoteDialog
          open={mentionOpen}
          onOpenChange={setMentionOpen}
          matches={mentionMatches.data?.data}
          isLoading={mentionMatches.isLoading}
          onSearchChange={(q, t) => {
            setMentionSearch(q);
            setMentionType(t);
          }}
          onSelectEntity={(entity: MentionableEntity) => {
            if (!detail.data) return;
            createMention.mutate({
              noteId: detail.data.id,
              data: {
                mentionType: entity.type as NoteMentionRecord['mentionType'],
                targetId: entity.id,
                displayText: entity.label,
              },
            });
          }}
        />

        <CommentsNoteDialog
          open={commentsOpen}
          onOpenChange={setCommentsOpen}
          comments={noteComments.data}
          isSubmitting={createComment.isPending}
          isUpdatingStatus={updateCommentStatus.isPending}
          onSubmitComment={(body) => {
            if (!detail.data) return;
            createComment.mutate({ noteId: detail.data.id, body });
          }}
          onUpdateStatus={(commentId, status) => {
            if (!detail.data) return;
            updateCommentStatus.mutate({
              noteId: detail.data.id,
              commentId,
              status,
            });
          }}
        />

        <HistoryNoteDialog
          open={historyOpen}
          onOpenChange={setHistoryOpen}
          revisions={noteRevisions.data}
          onRestoreRevision={restoreRevision}
        />

        <PatientPortalDialog
          open={portalOpen}
          onOpenChange={setPortalOpen}
          publications={portalPublications.data}
          isPublishing={portalLoading}
          onPublish={async (text) => {
            if (!detail.data) return;
            setPortalLoading(true);
            try {
              await notesApi.publishToPatientPortal(detail.data.id, {
                title: detail.data.title,
                summaryText: text,
                category: 'general_guidance',
              });
              toast.success('Publicado no portal do paciente');
              setPortalOpen(false);
            } catch (error) {
              toast.error(`Não foi possível publicar: ${(error as Error).message}`);
            } finally {
              setPortalLoading(false);
            }
          }}
          onRevoke={async (pubId) => {
            if (!detail.data) return;
            try {
              await notesApi.revokePortalPublication(detail.data.id, pubId);
              toast.success('Publicação revogada');
            } catch (error) {
              toast.error(`Não foi possível revogar: ${(error as Error).message}`);
            }
          }}
        />

        <AiSummaryDialog summary={aiSummary} onClose={() => setAiSummary(null)} />
      </>
    );
  }

  if (list.isLoading) return <LoadingState label="Carregando suas notas…" />;
  return (
    <>
      <NotesHome
        viewModel={homeModel}
        onCreateNote={() => createNote()}
        onReturnToSystem={handleReturnToSystem}
        onChangeFilter={(filter) => {
          setCurrentFilter(filter);
          setActiveSpaceId(undefined);
        }}
        onSearch={setSemanticQuery}
        onSelectNote={(id) => navigate(`/notes/${id}`, { state: location.state })}
        onSelectSpace={setActiveSpaceId}
        onToggleFavorite={(id) =>
          toggleFavorite.mutate({ noteId: id, favorite: !favorites.data?.includes(id) })
        }
      />
      <Button
        className="fixed bottom-5 right-5 z-20 shadow-lg"
        variant="outline"
        onClick={() => setTemplateOpen(true)}
      >
        <LayoutTemplate className="mr-2 size-4" />
        Usar template
      </Button>

      <StarterTemplatesDialog
        open={templateOpen}
        onOpenChange={setTemplateOpen}
        patientId={patientId}
        isCreating={create.isPending}
        onSelectTemplate={(template) => createNote(template)}
      />
    </>
  );
}

function LoadingState({ label }: { label: string }) {
  return (
    <div className="grid min-h-[60vh] place-items-center bg-background px-6 text-center">
      <div>
        <BookOpen className="mx-auto mb-3 size-6 text-primary" />
        <p className="font-semibold">{label}</p>
      </div>
    </div>
  );
}
