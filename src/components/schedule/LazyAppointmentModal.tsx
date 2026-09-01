/**
 * LazyAppointmentModal - Modal de agendamento com lazy loading
 *
 * Performance: Carrega formulário apenas quando necessário
 * - React.lazy para code splitting
 * - Suspense com fallback otimizado
 * - Preloading na hover
 * - Cache de componentes
 */

import React, { lazy, Suspense, useState, useCallback, useRef, useEffect, memo } from "react";
import { Appointment } from "@/types";
import type { AppointmentModalProps } from "./AppointmentModal";

// Lazy load do modal completo
const AppointmentModalContent = lazy(() => import("./AppointmentModal"));

// Skeleton loading otimizado
const ModalSkeleton = () => (
  <div className="p-6 space-y-6">
    <div className="flex items-center justify-between">
      <div className="space-y-2">
        <div className="h-8 w-64 bg-muted/20 rounded-lg animate-pulse" />
        <div className="h-4 w-48 bg-muted/10 rounded animate-pulse" />
      </div>
      <div className="h-8 w-8 bg-muted/20 rounded-full animate-pulse" />
    </div>

    <div className="space-y-4">
      {[...Array(5)].map((_, i) => (
        <div key={i} className="space-y-2">
          <div className="h-4 w-24 bg-muted/10 rounded animate-pulse" />
          <div className="h-10 w-full bg-muted/20 rounded-lg animate-pulse" />
        </div>
      ))}
    </div>

    <div className="flex gap-3 pt-4 border-t">
      <div className="h-10 flex-1 bg-muted/20 rounded-lg animate-pulse" />
      <div className="h-10 flex-1 bg-muted/20 rounded-lg animate-pulse" />
    </div>
  </div>
);

interface LazyAppointmentModalProps extends AppointmentModalProps {
  onSave?: (appointment: Appointment) => void;
  onDelete?: (appointment: Appointment) => void;
  className?: string;
  preloadOnHover?: boolean;
}

export const LazyAppointmentModal = memo(
  ({
    isOpen,
    onClose,
    appointment,
    defaultDate,
    defaultTime,
    defaultPatientId,
    mode,
    therapists,
    patients,
    onSave: _onSave,
    onDelete: _onDelete,
    className,
    preloadOnHover = true,
  }: LazyAppointmentModalProps) => {
    const [, setIsLoaded] = useState(false);
    const [shouldLoad, setShouldLoad] = useState(false);
    const modalRef = useRef<HTMLDivElement>(null);
    const preloadedRef = useRef(false);

    // Preload do componente
    const preload = useCallback(() => {
      if (preloadedRef.current) return;
      preloadedRef.current = true;

      // Trigger lazy load
      import("./AppointmentModal");
      setIsLoaded(true);
    }, []);

    // Close on escape
    useEffect(() => {
      const handleEscape = (e: KeyboardEvent) => {
        if (e.key === "Escape" && isOpen) {
          onClose();
        }
      };

      document.addEventListener("keydown", handleEscape);
      return () => document.removeEventListener("keydown", handleEscape);
    }, [isOpen, onClose]);

    // Preload quando modal está quase aberto (hover no trigger button)
    useEffect(() => {
      if (preloadOnHover && shouldLoad) {
        preload();
      }
    }, [shouldLoad, preloadOnHover, preload]);

    // Expor método de preload
    useEffect(() => {
      const element = modalRef.current;
      if (!element || !preloadOnHover) return;

      const handleMouseEnter = () => setShouldLoad(true);
      element.addEventListener("mouseenter", handleMouseEnter);

      return () => element?.removeEventListener("mouseenter", handleMouseEnter);
    }, [preloadOnHover]);

    // Carregar quando modal abre
    useEffect(() => {
      if (isOpen) {
        preload();
      }
    }, [isOpen, preload]);

    if (!isOpen) return null;

    /*
     * Renderiza SO o carregamento sob demanda -- sem overlay, sem header.
     *
     * Este componente mantinha um modal proprio (backdrop + caixa + titulo
     * "Novo Agendamento" + botao Fechar) e, dentro dele, montava o
     * AppointmentModal, que por sua vez abre o SEU proprio CustomModal com o
     * seu AppointmentModalHeader. Resultado: dois modais aninhados, dois
     * headers no DOM e -- o que quebrava a tela -- DOIS formularios.
     *
     * O usuario interagia com um e a tela exibia o outro, entao escolher um
     * fisioterapeuta (ou estagiario, ou status, ou digitar nas observacoes)
     * gravava num form e lia do outro: o campo voltava sozinho ao estado
     * inicial. Medido no navegador: o onValueChange recebia o id certo,
     * nenhum reset acontecia, e mesmo assim o _formValues do form inspecionado
     * nunca era escrito -- porque era o form do outro modal.
     *
     * O chrome (backdrop, titulo, botao de fechar, animacao) vive no
     * AppointmentModal. Aqui fica apenas o Suspense.
     */
    return (
      <Suspense fallback={<ModalSkeleton />}>
        <AppointmentModalContent
          isOpen={isOpen}
          onClose={onClose}
          appointment={appointment}
          defaultDate={defaultDate}
          defaultTime={defaultTime}
          defaultPatientId={defaultPatientId}
          mode={mode}
          therapists={therapists}
          patients={patients}
        />
      </Suspense>
    );
  }
);

LazyAppointmentModal.displayName = "LazyAppointmentModal";

// Hook para preloading do modal
export const useAppointmentModalPreload = () => {
  const preload = useCallback(() => {
    import("./AppointmentModal");
  }, []);

  return { preload };
};
