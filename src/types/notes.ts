/**
 * Tipos de notas para a camada de UI.
 *
 * Os seis dialogos em features/notes/components e a pagina Notes.tsx importam
 * daqui, mas o arquivo nunca foi commitado — o refactor que extraiu os dialogos
 * trouxe os consumidores e nao o modulo. Sao 6 erros de compilacao, e os
 * dialogos nao carregam.
 *
 * Nada aqui e tipo novo: sete dos nove simbolos ja existiam em api/v2/notes, e
 * os outros dois sao os campos correspondentes de NotePermissionRecord, obtidos
 * por acesso indexado para nao duplicar a uniao e nao deixar as duas versoes
 * divergirem depois.
 */
import type { NotePermissionRecord } from "@/api/v2/notes";

export type {
  MentionableEntity,
  NoteAttachmentRecord,
  NoteCommentRecord,
  NoteMentionRecord,
  NotePermissionRecord,
  NotePortalPublicationRecord,
  NoteRevisionRecord,
} from "@/api/v2/notes";

/** Quem recebe o compartilhamento. Conferido: ShareNoteDialog usa 'user'. */
export type ShareSubjectType = NotePermissionRecord["subjectType"];

/** Nivel de acesso concedido. Conferido: ShareNoteDialog usa 'editor'. */
export type NoteAccessRole = NotePermissionRecord["accessRole"];
