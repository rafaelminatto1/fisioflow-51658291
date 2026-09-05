import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { useColors } from "@/hooks/useColorScheme";
import {
  CalendarAppointment,
  presentAppointmentEvent,
} from "@/lib/calendar";

type Props = {
  appointment: CalendarAppointment;
};

export function AppointmentCalendarActions({ appointment }: Props) {
  const colors = useColors();
  const [isAdding, setIsAdding] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const isOpeningRef = useRef(false);

  const addToCalendar = async () => {
    if (isOpeningRef.current) return;

    isOpeningRef.current = true;
    setIsAdding(true);
    setMessage(null);
    const result = await presentAppointmentEvent(appointment);
    isOpeningRef.current = false;
    setIsAdding(false);

    if (result.status === "saved") {
      setMessage("Horário adicionado ao calendário.");
    } else if (result.status === "error" || result.status === "unavailable") {
      setMessage("Não foi possível abrir o calendário. Tente novamente neste aparelho.");
    }
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity
        accessibilityLabel="Adicionar ao calendário"
        accessibilityRole="button"
        disabled={isAdding}
        onPress={addToCalendar}
        style={[styles.primaryButton, { backgroundColor: colors.primary }]}
      >
        {isAdding ? (
          <ActivityIndicator color="#FFFFFF" size="small" />
        ) : (
          <Ionicons color="#FFFFFF" name="calendar-outline" size={18} />
        )}
        <Text style={styles.primaryButtonText}>
          {isAdding ? "Abrindo calendário..." : "Adicionar ao calendário"}
        </Text>
      </TouchableOpacity>
      {message ? (
        <Text accessibilityLiveRegion="polite" style={[styles.message, { color: colors.success }]}>
          {message}
        </Text>
      ) : null}
      <TouchableOpacity
        accessibilityLabel="Adicionar sempre automaticamente"
        accessibilityRole="button"
        disabled
        style={[
          styles.automaticButton,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Ionicons color={colors.textSecondary} name="sync-outline" size={18} />
        <Text style={[styles.automaticButtonText, { color: colors.textSecondary }]}>
          Adicionar sempre automaticamente
        </Text>
      </TouchableOpacity>
      <Text style={[styles.explanation, { color: colors.textSecondary }]}>
        Sincronização automática estará disponível em breve.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
    marginTop: 12,
  },
  primaryButton: {
    minHeight: 44,
    alignItems: "center",
    borderRadius: 12,
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  message: {
    fontSize: 13,
  },
  automaticButton: {
    minHeight: 44,
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  automaticButtonText: {
    fontSize: 14,
    fontWeight: "600",
  },
  explanation: {
    fontSize: 12,
  },
});
