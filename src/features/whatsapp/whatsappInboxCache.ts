import { get, set, del } from "idb-keyval";
import type { Conversation, Message } from "@/services/whatsapp-api";

const CACHE_KEY_CONVERSATIONS = "fisioflow:wa:inbox:conversations:v1";
const CACHE_KEY_LAST_SYNC = "fisioflow:wa:inbox:last_sync:v1";
const CACHE_KEY_MESSAGES_PREFIX = "fisioflow:wa:messages:v1:";

/** Memory fallback in case IndexedDB is unavailable */
const memoryStore = new Map<string, unknown>();

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof window.indexedDB !== "undefined";
}

async function safeGet<T>(key: string): Promise<T | null> {
  if (!isBrowser()) {
    return (memoryStore.get(key) as T) ?? null;
  }
  try {
    const value = await get<T>(key);
    if (value !== undefined && value !== null) {
      return value;
    }
  } catch {
    // Fallback to localStorage
    try {
      const raw = localStorage.getItem(key);
      if (raw) return JSON.parse(raw) as T;
    } catch {
      // ignore
    }
  }
  return (memoryStore.get(key) as T) ?? null;
}

async function safeSet<T>(key: string, value: T): Promise<void> {
  memoryStore.set(key, value);
  if (!isBrowser()) return;

  try {
    await set(key, value);
  } catch {
    // Fallback to localStorage
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // localStorage quota exceeded or unavailable
    }
  }
}

/**
 * Lê as conversas do cache local (IndexedDB) instantaneamente (< 50ms).
 */
export async function getCachedConversations(): Promise<Conversation[] | null> {
  const cached = await safeGet<Conversation[]>(CACHE_KEY_CONVERSATIONS);
  if (Array.isArray(cached) && cached.length > 0) {
    return cached;
  }
  return null;
}

/**
 * Salva a lista de conversas no cache local.
 */
export async function saveCachedConversations(conversations: Conversation[]): Promise<void> {
  await safeSet(CACHE_KEY_CONVERSATIONS, conversations);
}

/**
 * Obtém o timestamp ISO da última sincronização bem-sucedida.
 */
export async function getLastSyncTime(): Promise<string | null> {
  return safeGet<string>(CACHE_KEY_LAST_SYNC);
}

/**
 * Atualiza o timestamp da última sincronização.
 */
export async function saveLastSyncTime(timestamp: string): Promise<void> {
  await safeSet(CACHE_KEY_LAST_SYNC, timestamp);
}

/**
 * Mescla as conversas recém-chegadas com as conversas cacheadas:
 * - Substitui conversas com o mesmo id
 * - Insere novas conversas no topo
 * - Mantém a ordenação cronológica decrescente
 */
export function mergeConversations(
  cached: Conversation[],
  incoming: Conversation[],
): Conversation[] {
  if (!cached || cached.length === 0) return incoming;
  if (!incoming || incoming.length === 0) return cached;

  const map = new Map<string, Conversation>();

  // Popula mapa com o cache
  for (const conv of cached) {
    map.set(conv.id, conv);
  }

  // Sobrescreve com as mais recentes que vieram do servidor
  for (const conv of incoming) {
    map.set(conv.id, conv);
  }

  const merged = Array.from(map.values());

  // Ordena por lastMessageAt / createdAt
  return merged.sort((a, b) => {
    const timeA = new Date(a.lastMessageAt ?? a.createdAt).getTime() || 0;
    const timeB = new Date(b.lastMessageAt ?? b.createdAt).getTime() || 0;
    return timeB - timeA;
  });
}

/**
 * Obtém mensagens cacheadas de forma síncrona (0ms de latência) da memória.
 */
export function getCachedMessagesSync(conversationId: string): Message[] | null {
  const cached = memoryStore.get(`${CACHE_KEY_MESSAGES_PREFIX}${conversationId}`);
  if (Array.isArray(cached) && cached.length > 0) {
    return cached as Message[];
  }
  return null;
}

/**
 * Salva mensagens em memória de forma síncrona imediata.
 */
export function setCachedMessagesSync(conversationId: string, messages: Message[]): void {
  const sliced = messages.slice(-150);
  memoryStore.set(`${CACHE_KEY_MESSAGES_PREFIX}${conversationId}`, sliced);
}

/**
 * Obtém mensagens cacheadas de uma conversa individual (tenta memória primeiro, depois IndexedDB).
 */
export async function getCachedMessages(conversationId: string): Promise<Message[] | null> {
  const sync = getCachedMessagesSync(conversationId);
  if (sync) return sync;

  const cached = await safeGet<Message[]>(`${CACHE_KEY_MESSAGES_PREFIX}${conversationId}`);
  if (Array.isArray(cached) && cached.length > 0) {
    memoryStore.set(`${CACHE_KEY_MESSAGES_PREFIX}${conversationId}`, cached);
    return cached;
  }
  return null;
}

/**
 * Salva mensagens de uma conversa no cache local e em memória síncrona.
 */
export async function saveCachedMessages(
  conversationId: string,
  messages: Message[],
): Promise<void> {
  const sliced = messages.slice(-150);
  memoryStore.set(`${CACHE_KEY_MESSAGES_PREFIX}${conversationId}`, sliced);
  await safeSet(`${CACHE_KEY_MESSAGES_PREFIX}${conversationId}`, sliced);
}

/**
 * Limpa todo o cache local do WhatsApp (por exemplo, ao deslogar ou resetar).
 */
export async function clearWhatsAppCache(): Promise<void> {
  memoryStore.clear();
  try {
    await del(CACHE_KEY_CONVERSATIONS);
    await del(CACHE_KEY_LAST_SYNC);
  } catch {
    // ignore
  }
  try {
    localStorage.removeItem(CACHE_KEY_CONVERSATIONS);
    localStorage.removeItem(CACHE_KEY_LAST_SYNC);
  } catch {
    // ignore
  }
}
