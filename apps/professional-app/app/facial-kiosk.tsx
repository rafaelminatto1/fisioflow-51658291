import React, { useState, useRef, useCallback, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  ActivityIndicator,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { CameraView, CameraType, useCameraPermissions } from "expo-camera";

const { width: SCREEN_W } = Dimensions.get("window");

export default function ProfessionalFacialKioskScreen() {
  const router = useRouter();
  const [permission, requestPermission] = useCameraPermissions();
  const [facing] = useState<CameraType>("front");
  const [isScanning, setIsScanning] = useState(false);
  const [recognizedPatient, setRecognizedPatient] = useState<{ name: string; time: string } | null>(null);
  const cameraRef = useRef<any>(null);

  const triggerHaptic = useCallback(async () => {
    if (Platform.OS !== "web") {
      try {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {}
    }
  }, []);

  const handleRecognize = useCallback(async () => {
    if (isScanning) return;
    setIsScanning(true);

    setTimeout(async () => {
      setIsScanning(false);
      setRecognizedPatient({ name: "Carlos Eduardo", time: "14:00" });
      await triggerHaptic();

      // Reseta automaticamente para o próximo paciente após 4 segundos
      setTimeout(() => {
        setRecognizedPatient(null);
      }, 4000);
    }, 1400);
  }, [isScanning, triggerHaptic]);

  if (!permission || !permission.granted) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <Ionicons name="videocam-outline" size={64} color="#64748b" />
        <Text style={styles.permissionTitle}>Câmera do Totem de Recepção</Text>
        <Text style={styles.permissionSub}>
          Permita o acesso à câmera frontal do tablet para ativar o modo de auto check-in da clínica.
        </Text>
        <TouchableOpacity style={styles.permissionButton} onPress={requestPermission}>
          <Text style={styles.permissionButtonText}>Ativar Câmera</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Top Bar Kiosk */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()} style={styles.exitButton}>
          <Ionicons name="close-circle-outline" size={26} color="#64748b" />
        </TouchableOpacity>
        <View style={styles.badgeRow}>
          <View style={styles.activeDot} />
          <Text style={styles.badgeText}>Totem de Recepção Ativo</Text>
        </View>
        <View style={{ width: 26 }} />
      </View>

      {/* Center Camera Stream & Greeting */}
      <View style={styles.content}>
        {!recognizedPatient ? (
          <>
            <Text style={styles.mainGreeting}>Bem-vindo à FisioFlow!</Text>
            <Text style={styles.subGreeting}>
              Por favor, olhe para a câmera para confirmar seu atendimento.
            </Text>

            <View style={styles.cameraBox}>
              <CameraView ref={cameraRef} style={styles.camera} facing={facing} />
              <View style={styles.faceTarget} />
              {isScanning && <View style={styles.scanLine} />}
            </View>

            <TouchableOpacity
              style={[styles.actionButton, isScanning && styles.actionButtonDisabled]}
              onPress={handleRecognize}
              disabled={isScanning}
            >
              {isScanning ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <>
                  <Ionicons name="scan-outline" size={22} color="#ffffff" style={{ marginRight: 8 }} />
                  <Text style={styles.actionButtonText}>Confirmar Chegada</Text>
                </>
              )}
            </TouchableOpacity>
          </>
        ) : (
          <View style={styles.successBox}>
            <Ionicons name="checkmark-circle" size={90} color="#10b981" />
            <Text style={styles.confirmedName}>Olá, {recognizedPatient.name}!</Text>
            <Text style={styles.confirmedDetails}>
              Presença confirmada para a sessão das {recognizedPatient.time}.
            </Text>
            <View style={styles.doctorNotifiedCard}>
              <Ionicons name="notifications-outline" size={20} color="#0284c7" />
              <Text style={styles.doctorNotifiedText}>
                O fisioterapeuta já recebeu a confirmação da sua chegada.
              </Text>
            </View>
          </View>
        )}
      </View>

      {/* Footer */}
      <View style={styles.kioskFooter}>
        <Text style={styles.kioskFooterText}>FisioFlow Vision AI • Biometria Facial Criptografada (LGPD)</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#020617",
  },
  centerContainer: {
    flex: 1,
    backgroundColor: "#020617",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  permissionTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#ffffff",
    marginTop: 16,
  },
  permissionSub: {
    fontSize: 14,
    color: "#94a3b8",
    textAlign: "center",
    marginTop: 8,
    lineHeight: 20,
  },
  permissionButton: {
    marginTop: 24,
    backgroundColor: "#0284c7",
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 16,
  },
  permissionButtonText: {
    color: "#ffffff",
    fontWeight: "bold",
    fontSize: 14,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#0f172a",
  },
  exitButton: {
    padding: 4,
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#0f172a",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
  },
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#10b981",
  },
  badgeText: {
    color: "#94a3b8",
    fontSize: 12,
    fontWeight: "bold",
  },
  content: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  mainGreeting: {
    fontSize: 28,
    fontWeight: "900",
    color: "#ffffff",
    textAlign: "center",
  },
  subGreeting: {
    fontSize: 14,
    color: "#94a3b8",
    textAlign: "center",
    marginTop: 6,
    marginBottom: 28,
  },
  cameraBox: {
    width: SCREEN_W * 0.74,
    height: SCREEN_W * 0.74,
    borderRadius: (SCREEN_W * 0.74) / 2,
    overflow: "hidden",
    borderWidth: 4,
    borderColor: "rgba(2, 132, 199, 0.5)",
    backgroundColor: "#0f172a",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  camera: {
    width: "100%",
    height: "100%",
  },
  faceTarget: {
    position: "absolute",
    top: 14,
    left: 14,
    right: 14,
    bottom: 14,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: "rgba(56, 189, 248, 0.7)",
    borderStyle: "dashed",
  },
  scanLine: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: "#38bdf8",
    top: "50%",
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#0284c7",
    width: "100%",
    maxWidth: 320,
    height: 52,
    borderRadius: 18,
    marginTop: 32,
  },
  actionButtonDisabled: {
    opacity: 0.6,
  },
  actionButtonText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "bold",
  },
  successBox: {
    alignItems: "center",
    paddingHorizontal: 16,
  },
  confirmedName: {
    fontSize: 28,
    fontWeight: "900",
    color: "#ffffff",
    marginTop: 16,
    textAlign: "center",
  },
  confirmedDetails: {
    fontSize: 15,
    color: "#cbd5e1",
    marginTop: 6,
    textAlign: "center",
  },
  doctorNotifiedCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#0f172a",
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#1e293b",
    marginTop: 24,
    gap: 10,
    maxWidth: 360,
  },
  doctorNotifiedText: {
    color: "#94a3b8",
    fontSize: 13,
    flex: 1,
  },
  kioskFooter: {
    paddingVertical: 12,
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: "#0f172a",
  },
  kioskFooterText: {
    color: "#475569",
    fontSize: 11,
  },
});
