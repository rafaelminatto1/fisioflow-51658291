/**
 * R8.4 — Offline-First Mobile: useOnlineStatus hook
 *
 * Estado de conectividade + estado da fila de sync para componentes
 * que precisam reagir a mudanças (SyncStatusBadge, indicadores em
 * headers, desabilitar botões de upload quando offline, etc.).
 *
 * Combina NetInfo (detecta online/offline do device) com a
 * OfflineQueue (sabe quantas ops estão pendentes e se está em drain).
 *
 * Decisões:
 *   - `isSyncing` é exposto como `false` por padrão — o drain é
 *     disparado por uma camada acima (sync on reconnect) e o hook
 *     só observa. Para tracking fino de "drain em andamento" use
 *     `OfflineQueue.subscribe` diretamente.
 *   - `lastSyncAt` é o timestamp da última gravação bem-sucedida na
 *     fila (a queue atualiza após cada save). Persistido em
 *     AsyncStorage sob `@fisioflow_last_sync`.
 *   - Sem teste: o hook depende de NetInfo + AsyncStorage; cobertura
 *     efetiva vem dos testes da OfflineQueue e de testes E2E do app.
 */

import { useEffect, useState } from "react";
import NetInfo, { type NetInfoState } from "@react-native-community/netinfo";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { getOfflineQueue } from "@/lib/sync/queue";

export interface OnlineStatus {
  isOnline: boolean;
  pendingCount: number;
  lastSyncAt: Date | null;
  isSyncing: boolean;
}

const LAST_SYNC_KEY = "@fisioflow_last_sync";

export function useOnlineStatus(): OnlineStatus {
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [lastSyncAt, setLastSyncAt] = useState<Date | null>(null);
  const [isSyncing] = useState<boolean>(false);

  useEffect(() => {
    // 1) NetInfo — detecção de rede.
    const unsubscribeNet = NetInfo.addEventListener((state: NetInfoState) => {
      const reachable =
        state.isConnected === true &&
        (state.isInternetReachable === true || state.isInternetReachable === null);
      setIsOnline(reachable);
    });
    // Estado inicial (algumas plataformas só disparam após mudança).
    NetInfo.fetch().then((state) => {
      const reachable =
        state.isConnected === true &&
        (state.isInternetReachable === true || state.isInternetReachable === null);
      setIsOnline(reachable);
    }).catch(() => {
      // best-effort; default true para não esconder UI
    });

    // 2) OfflineQueue — contagem de pendentes.
    const queue = getOfflineQueue();
    let cancelled = false;
    const refresh = async () => {
      try {
        const count = await queue.size();
        if (!cancelled) setPendingCount(count);
      } catch {
        /* best-effort */
      }
    };
    refresh();
    const unsubscribeQueue = queue.subscribe(() => {
      refresh();
    });

    // 3) lastSyncAt — leitura única + observer do AsyncStorage.
    AsyncStorage.getItem(LAST_SYNC_KEY)
      .then((raw) => {
        if (cancelled) return;
        if (raw) {
          const ts = Number(raw);
          if (Number.isFinite(ts) && ts > 0) setLastSyncAt(new Date(ts));
        }
      })
      .catch(() => {
        /* best-effort */
      });

    return () => {
      cancelled = true;
      unsubscribeNet();
      unsubscribeQueue();
    };
  }, []);

  return { isOnline, pendingCount, lastSyncAt, isSyncing };
}

/**
 * Helper para gravar o lastSyncAt atual (chamado por quem acabou
 * um drain bem-sucedido).
 */
export async function markSyncedNow(): Promise<void> {
  try {
    await AsyncStorage.setItem(LAST_SYNC_KEY, String(Date.now()));
  } catch {
    /* best-effort */
  }
}
