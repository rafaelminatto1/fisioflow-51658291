import type { Connection, ConnectionContext, WSMessage } from "partyserver";
import { YServer } from "y-partyserver";
import * as Y from "yjs";
import { seedYDocFromHtml, yDocToHtml } from "@fisioflow/evolution-editor-schema";
import { getRawSql } from "../lib/db";
import type { Env } from "../types/env";

/** Estado persistido na conexão, inclusive após hibernação do Durable Object. */
type NotesConnectionState = {
  userId: string;
  organizationId: string;
  aclVersion: number;
  roles: string[];
};

type NoteAccess = {
  organization_id: string;
  owner_id: string;
  acl_version: number;
  can_edit: boolean;
};

function textProjection(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    // `&amp;` por ultimo, de proposito: desescapa-lo primeiro transforma
    // `&amp;lt;` em `&lt;`, que o replace seguinte vira `<` -- um `<` que nao
    // existia no texto original passa a existir na projecao.
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

async function loadEditableNote(
  env: Env,
  noteId: string,
  user: { uid: string; organizationId: string; role?: string; roles?: string[] },
): Promise<NoteAccess | null> {
  const roles = [...new Set([user.role, ...(user.roles ?? [])].filter((role): role is string => Boolean(role)))];
  const sql = getRawSql(env, "read");
  const result = await sql(
    `SELECT n.organization_id, n.owner_id, n.acl_version,
        EXISTS (
          SELECT 1
          FROM note_permissions p
          WHERE p.note_id = n.id
            AND p.organization_id = n.organization_id
            AND p.revoked_at IS NULL
            AND (p.expires_at IS NULL OR p.expires_at > NOW())
            AND p.capabilities @> ARRAY['edit_content'::note_capability]
            AND (
              (p.subject_type = 'user' AND p.subject_id = $2)
              OR (p.subject_type = 'organization' AND p.subject_id = $3)
              OR (p.subject_type = 'role' AND p.subject_id = ANY($4::text[]))
            )
        ) AS can_edit
       FROM notes n
       WHERE n.id = $1 AND n.organization_id = $3 AND n.deleted_at IS NULL
       LIMIT 1`,
    [noteId, user.uid, user.organizationId, roles],
  );
  const note = result.rows?.[0] as NoteAccess | undefined;
  if (!note || (note.owner_id !== user.uid && !note.can_edit)) return null;
  return note;
}

/**
 * Sala Yjs por nota. O Y.Doc é a fonte canônica para edição colaborativa;
 * HTML/texto são projeções usadas pela leitura, busca e exportação da API.
 */
export class NotesCollaboration extends YServer<Env> {
  static callbackOptions = { debounceWait: 1500, debounceMaxWait: 8000 };

  /** Recebe eventos internos da API e avisa os sockets sem expor conteúdo. */
  override async onRequest(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (request.method !== "POST" || url.pathname !== "/__sync-event") {
      return new Response("Not found", { status: 404 });
    }

    const token = request.headers.get("X-FisioFlow-Sync-Token");
    if (!token || !this.env.FISIOFLOW_CONFIG) return new Response("Unauthorized", { status: 401 });
    const key = `notes:sync-event:${token}`;
    const raw = await this.env.FISIOFLOW_CONFIG.get(key, "text");
    await this.env.FISIOFLOW_CONFIG.delete(key);
    if (!raw) return new Response("Expired", { status: 410 });

    try {
      const event = JSON.parse(raw) as { noteId: string; organizationId: string; operationId: string; revision: number };
      if (event.noteId !== this.name || !event.organizationId || !event.operationId) {
        return new Response("Invalid event", { status: 400 });
      }
      const message = JSON.stringify({
        type: "note-sync-operation",
        operationId: event.operationId,
        revision: event.revision,
      });
      for (const connection of this.getConnections()) {
        this.sendCustomMessage(connection, message);
      }
      return Response.json({ ok: true });
    } catch {
      return new Response("Invalid event", { status: 400 });
    }
  }

  override onCustomMessage(_connection: Connection, _message: string): void {
    // Client custom messages are intentionally ignored for now. All writes
    // still pass through the authenticated Yjs/HTTP paths.
  }

  private async loadDocumentState(): Promise<void> {
    const sql = getRawSql(this.env, "read");
    const result = await sql(
      `SELECT yjs_state, content_html, content_text FROM notes WHERE id = $1 AND deleted_at IS NULL LIMIT 1`,
      [this.name],
    );
    const row = result.rows?.[0] as { yjs_state?: Uint8Array | null; content_html?: string | null; content_text?: string | null } | undefined;
    const fragment = this.document.getXmlFragment("default");
    if (fragment.length) fragment.delete(0, fragment.length);
    if (row?.yjs_state?.byteLength) {
      Y.applyUpdate(this.document, row.yjs_state);
      return;
    }
    const seed = row?.content_html?.trim() || (row?.content_text?.trim() ? `<p>${row.content_text}</p>` : "");
    if (seed) seedYDocFromHtml(this.document, seed);
  }

  async onConnect(connection: Connection, ctx: ConnectionContext): Promise<void> {
    const ticket = new URL(ctx.request.url).searchParams.get("ticket");
    const ticketKey = ticket ? `notes:collaboration-ticket:${ticket}` : "";
    const rawTicket = ticketKey && this.env.FISIOFLOW_CONFIG
      ? await this.env.FISIOFLOW_CONFIG.get(ticketKey, "text")
      : null;
    if (ticketKey) await this.env.FISIOFLOW_CONFIG?.delete(ticketKey);
    const user = rawTicket ? (() => {
      try {
        const payload = JSON.parse(rawTicket) as { noteId?: string; userId?: string; organizationId?: string; roles?: string[] };
        return payload.noteId === this.name && payload.userId && payload.organizationId
          ? { uid: payload.userId, organizationId: payload.organizationId, roles: payload.roles ?? [] }
          : null;
      } catch { return null; }
    })() : null;
    if (!user) {
      connection.close(4401, "unauthorized");
      return;
    }

    const note = await loadEditableNote(this.env, this.name, user).catch((error) => {
      console.error("[NotesCollaboration] access lookup failed", error);
      return null;
    });
    if (!note) {
      connection.close(4403, "forbidden");
      return;
    }

    connection.setState({
      userId: user.uid,
      organizationId: user.organizationId,
      aclVersion: note.acl_version,
      roles: [...new Set(user.roles ?? [])],
    } satisfies NotesConnectionState);
    await super.onConnect(connection, ctx);
  }

  /** Revalida a ACL antes de aceitar cada update, incluindo sockets hibernados. */
  override async onMessage(connection: Connection, message: WSMessage): Promise<void> {
    const state = connection.state as NotesConnectionState | null;
    if (!state) {
      connection.close(4401, "missing connection state");
      return;
    }
    const note = await loadEditableNote(this.env, this.name, {
      uid: state.userId,
      organizationId: state.organizationId,
      roles: state.roles,
    }).catch(() => null);
    if (!note) {
      connection.close(4403, "permission revoked");
      return;
    }
    if (note.acl_version !== state.aclVersion) {
      // Uma restauração invalida o snapshot em memória. Recarregar antes do
      // próximo update impede que um socket antigo sobrescreva a versão restaurada.
      await this.loadDocumentState().catch(() => undefined);
      connection.setState({ ...state, aclVersion: note.acl_version });
    }
    await super.onMessage(connection, message);
  }

  async onLoad(): Promise<void> {
    try {
      await this.loadDocumentState();
    } catch (error) {
      console.error("[NotesCollaboration] unable to seed Y.Doc", error);
      this.env.ANALYTICS?.writeDataPoint?.({ blobs: ["notes_collab_seed_error", this.name], doubles: [1] });
    }
  }

  async onSave(): Promise<void> {
    try {
      const contentYdoc = Y.encodeStateAsUpdate(this.document);
      const contentHtml = yDocToHtml(this.document);
      const contentText = textProjection(contentHtml);
      const sql = getRawSql(this.env, "write");
      await sql(
        `UPDATE notes
         SET yjs_state = $1, content_html = $2, content_text = $3,
             updated_at = NOW(), last_auto_save_at = NOW(), metadata_version = metadata_version + 1
         WHERE id = $4 AND deleted_at IS NULL`,
        [contentYdoc, contentHtml, contentText, this.name],
      );
    } catch (error) {
      console.error("[NotesCollaboration] persistence failed", error);
      this.env.ANALYTICS?.writeDataPoint?.({ blobs: ["notes_collab_save_error", this.name], doubles: [1] });
    }
  }
}
