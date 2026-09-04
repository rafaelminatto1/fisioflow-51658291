/**
 * R8.4 — Offline-First Mobile: SyncStatusBadge
 *
 * Badge compacto que aparece no header de cada tab indicando o
 * estado de sincronização. Consome `useOnlineStatus` e renderiza:
 *
 *   - online    → ponto verde, sem texto
 *   - syncing   → ponto azul + spinner + "Sincronizando..."
 *   - offline   → ponto cinza + "Offline" + contador de pendentes
 *   - error     → ponto vermelho + "Erro de sync" (reservado p/ futuro)
 *
 * Não tem teste próprio — a cobertura fica por conta do hook e
 * inspeção visual nas 3 tabs migradas.
 */

import { View, Text, StyleSheet, ActivityIndicator } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { useColors } from "@/hooks/useColorScheme";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";

export type SyncBadgeState = "online" | "offline" | "syncing" | "error";

export function SyncStatusBadge() {
  const colors = useColors();
  const { isOnline, pendingCount, isSyncing, lastSyncAt } = useOnlineStatus();

  let state: SyncBadgeState = "online";
  if (isSyncing) state = "syncing";
  else if (!isOnline) state = "offline";

  const config: Record<
    SyncBadgeState,
    { bg: string; fg: string; icon: string; label: string }
  > = {
    online: {
      bg: colors.success + "22",
      fg: colors.success,
      icon: "cloud-done-outline",
      label: "Online",
    },
    syncing: {
      bg: colors.info + "22",
      fg: colors.info,
      icon: "sync-outline",
      label: "Sincronizando",
    },
    offline: {
      bg: colors.textMuted + "22",
      fg: colors.textMuted,
      icon: "cloud-offline-outline",
      label:
        pendingCount > 0
          ? `Offline · ${pendingCount} pendente${pendingCount === 1 ? "" : "s"}`
          : "Offline",
    },
    error: {
      bg: colors.error + "22",
      fg: colors.error,
      icon: "alert-circle-outline",
      label: "Erro de sync",
    },
  };

  const { bg, fg, icon, label } = config[state];

  return (
    <View
      style={[styles.container, { backgroundColor: bg }]}
      accessibilityRole="text"
      accessibilityLabel={`Status de sincronização: ${label}`}
    >
      {state === "syncing" ? (
        <ActivityIndicator size="small" color={fg} />
      ) : (
        <Ionicons name={icon as any} size={14} color={fg} />
      )}
      <Text style={[styles.text, { color: fg }]} numberOfLines={1}>
        {label}
      </Text>
      {state === "online" && lastSyncAt && (
        <Text style={[styles.lastSync, { color: fg }]}>
          · {formatTime(lastSyncAt)}
        </Text>
      )}
    </View>
  );
}

function formatTime(d: Date): string {
  const h = String(d.getHours()).padStart(2, "0");
  const m = String(d.getMinutes()).padStart(2, "0");
  return `${h}:${m}`;
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 6,
    alignSelf: "flex-start",
  },
  text: {
    fontSize: 12,
    fontWeight: "600",
  },
  lastSync: {
    fontSize: 11,
    fontWeight: "500",
  },
});
