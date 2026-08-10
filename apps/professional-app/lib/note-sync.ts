import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import { SyncOperationSchema, type SyncOperation } from "@fisioflow/core";
import { fetchApi } from "./api";

const DEVICE_ID_KEY = "fisioflow_device_id";
const SEQUENCE_KEY_PREFIX = "@fisioflow/note-sync-sequence/";

export class NoteSyncUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NoteSyncUnavailableError";
  }
}

export type NoteSyncPayload = Pick<SyncOperation, "noteId" | "baseRevision"> & {
  contentJson?: Record<string, unknown>;
  contentHtml?: string;
  contentText?: string;
};

async function nextSequence(noteId: string): Promise<number> {
  const key = `${SEQUENCE_KEY_PREFIX}${noteId}`;
  const previous = Number.parseInt((await SecureStore.getItemAsync(key)) ?? "0", 10);
  const sequence = Number.isSafeInteger(previous) && previous >= 0 ? previous + 1 : 1;
  await SecureStore.setItemAsync(key, String(sequence));
  return sequence;
}

export async function createNoteSyncOperation(
  actorId: string,
  payload: NoteSyncPayload,
): Promise<SyncOperation> {
  const deviceId = await SecureStore.getItemAsync(DEVICE_ID_KEY);
  if (!deviceId) throw new NoteSyncUnavailableError("Dispositivo confiável não registrado");

  const operation = {
    id: Crypto.randomUUID(),
    noteId: payload.noteId,
    actorId,
    deviceId,
    clientSequence: await nextSequence(payload.noteId),
    baseRevision: payload.baseRevision,
    kind: "note.update" as const,
    payload: {
      ...(payload.contentJson === undefined ? {} : { contentJson: payload.contentJson }),
      ...(payload.contentHtml === undefined ? {} : { contentHtml: payload.contentHtml }),
      ...(payload.contentText === undefined ? {} : { contentText: payload.contentText }),
    },
    createdAt: new Date().toISOString(),
  };

  return SyncOperationSchema.parse(operation);
}

export async function submitNoteSyncOperation(
  actorId: string,
  payload: NoteSyncPayload,
): Promise<{ operationId: string; revision: number }> {
  const operation = await createNoteSyncOperation(actorId, payload);
  try {
    const response = await fetchApi<{ data: { operationId: string; revision: number } }>(
      `/api/notes/${operation.noteId}/sync/operations`,
      { method: "POST", data: operation, skipOfflineQueue: true },
    );
    return response.data;
  } catch (error) {
    throw new NoteSyncUnavailableError(
      error instanceof Error ? error.message : "Não foi possível sincronizar a nota",
    );
  }
}
