// Configuração do Sentry para o frontend

import * as Sentry from "@sentry/react";
import { fisioLogger as logger } from "@/lib/errors/logger";

export function initSentry() {
  const dsn = import.meta.env.VITE_SENTRY_DSN;

  if (!dsn) {
    logger.debug("Sentry DSN não configurado. Monitoramento de erros desabilitado.", {}, "Sentry");
    return;
  }

  Sentry.init({
    dsn,
    environment: import.meta.env.MODE || "development",
    integrations: [
      Sentry.browserTracingIntegration(),
      Sentry.replayIntegration({
        maskAllText: true,
        blockAllMedia: true,
      }),
    ],
    // Performance Monitoring
    tracesSampleRate: import.meta.env.PROD ? 0.1 : 1.0,
    // Session Replay
    replaysSessionSampleRate: import.meta.env.PROD ? 0.1 : 1.0,
    replaysOnErrorSampleRate: 1.0,
    // Release tracking
    release: import.meta.env.VITE_APP_VERSION || "unknown",
    // Filtros de erros
    beforeSend(event, hint) {
      const error = hint.originalException;

      // Validação de formulário NÃO é erro de aplicação. O resolver do
      // react-hook-form lança ZodError toda vez que alguém submete um campo
      // vazio, e isso chegava ao Sentry como exceção: 29 ocorrências em seis
      // minutos vindas de um unico login vazio, promovidas a "escalating",
      // com zero usuarios impactados. Ruido assim treina o time a ignorar o
      // Sentry, que e pior do que nao ter Sentry.
      if (error && typeof error === "object") {
        const nome = (error as { name?: string }).name;
        if (nome === "ZodError") return null;
        // O resolver as vezes embrulha o ZodError num objeto com `issues`.
        if (Array.isArray((error as { issues?: unknown[] }).issues)) return null;
      }

      // Filtrar erros conhecidos que não são críticos
      if (event.exception) {
        if (error instanceof Error) {
          // Ignorar erros de rede quando offline
          if (error.message.includes("Failed to fetch") && !navigator.onLine) {
            return null;
          }
          // Ignorar erros de CORS em desenvolvimento
          if (error.message.includes("CORS") && import.meta.env.DEV) {
            return null;
          }
        }
      }
      return event;
    },
  });

  if (typeof window !== "undefined") {
    (
      window as Window & {
        Sentry?: typeof Sentry;
      }
    ).Sentry = Sentry;
  }
}

export { Sentry };
