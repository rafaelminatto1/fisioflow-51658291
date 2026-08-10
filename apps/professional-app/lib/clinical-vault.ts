import * as SecureStore from "expo-secure-store";
import { canUseClinicalOffline, type TrustedDeviceLease } from "@fisioflow/core";

const VAULT_SENTINEL_KEY = "@fisioflow/clinical-vault/sentinel-v1";
const VAULT_SERVICE = "com.fisioflow.professional.clinical-vault";

export class ClinicalVaultUnavailableError extends Error {
  constructor(message = "O cofre clínico ainda não está disponível neste dispositivo") {
    super(message);
    this.name = "ClinicalVaultUnavailableError";
  }
}

export interface ClinicalVaultStatus {
  registered: boolean;
  unlocked: boolean;
  clinicalOfflineEnabled: false;
  reason: "not_registered" | "locked" | "feature_pending" | "ready";
}

/**
 * Gate seguro para o armazenamento clínico nativo.
 *
 * O conteúdo clínico ainda não é escrito em AsyncStorage. Nesta fase o
 * SecureStore protege somente o sentinel/chave de desbloqueio e mantém a
 * política fail-closed até o backend criptográfico (SQLite/Keychain) ser
 * validado em iOS e Android.
 */
export class ClinicalVault {
  private unlocked = false;
  private registered = false;

  async register(): Promise<void> {
    await SecureStore.setItemAsync(VAULT_SENTINEL_KEY, "registered", {
      keychainService: VAULT_SERVICE,
      keychainAccessible: SecureStore.WHEN_PASSCODE_SET_THIS_DEVICE_ONLY,
      requireAuthentication: true,
      authenticationPrompt: "Autorize o acesso ao cofre clínico do FisioFlow",
    });
    this.registered = true;
    this.unlocked = false;
  }

  async unlock(lease: TrustedDeviceLease | null): Promise<boolean> {
    if (!canUseClinicalOffline(lease)) {
      this.unlocked = false;
      return false;
    }

    try {
      const sentinel = await SecureStore.getItemAsync(VAULT_SENTINEL_KEY, {
        keychainService: VAULT_SERVICE,
        requireAuthentication: true,
        authenticationPrompt: "Autentique para acessar o cofre clínico",
      });
      this.unlocked = sentinel === "registered";
      return this.unlocked;
    } catch {
      this.unlocked = false;
      return false;
    }
  }

  lock(): void {
    this.unlocked = false;
  }

  async clear(): Promise<void> {
    this.unlocked = false;
    this.registered = false;
    await SecureStore.deleteItemAsync(VAULT_SENTINEL_KEY, {
      keychainService: VAULT_SERVICE,
    });
  }

  status(): ClinicalVaultStatus {
    // This flag intentionally cannot become true until encrypted content
    // storage and its audit/recovery tests land in a later phase.
    return {
      registered: this.registered,
      unlocked: this.unlocked,
      clinicalOfflineEnabled: false,
      reason: this.unlocked ? "feature_pending" : this.registered ? "locked" : "not_registered",
    };
  }

  assertReady(): never {
    throw new ClinicalVaultUnavailableError();
  }
}

export const clinicalVault = new ClinicalVault();
