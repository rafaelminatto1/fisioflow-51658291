import { useEffect, useRef, useCallback } from "react";

// `focus-trap-react` NAO esta instalado nem declarado no package.json, e o
// `FocusTrapWrapper` que dependia dele nunca foi consumido: o unico usuario
// deste hook (ExerciseMediaGalleryModal) desestrutura apenas `announceMessage`.
// O import quebrava o build inteiro da web por causa de codigo morto, entao o
// wrapper saiu. Para ativar focus trap de verdade: instalar a lib, restaurar o
// wrapper (veja o historico deste arquivo) e ENVOLVER o conteudo do modal com
// ele -- sem esse ultimo passo, nada muda.

interface UseGalleryFocusTrapOptions {
  isActive: boolean;
  onActivate?: () => void;
  onDeactivate?: () => void;
  restoreFocusTarget?: HTMLElement | null;
  announce?: (message: string) => void;
}

export function useGalleryFocusTrap({
  isActive,
  onActivate,
  onDeactivate,
  restoreFocusTarget,
  announce,
}: UseGalleryFocusTrapOptions) {
  const previousActiveElement = useRef<HTMLElement | null>(null);
  const announceTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleActivate = useCallback(() => {
    previousActiveElement.current = restoreFocusTarget || (document.activeElement as HTMLElement);
    onActivate?.();
    announce?.("Galeria aberta. Use setas para navegar, Escape para fechar.");
  }, [onActivate, restoreFocusTarget, announce]);

  const handleDeactivate = useCallback(() => {
    if (previousActiveElement.current) {
      (previousActiveElement.current as HTMLElement).focus();
      previousActiveElement.current = null;
    }
    onDeactivate?.();
    announce?.("Galeria fechada");
  }, [onDeactivate, announce]);

  const announceMessage = useCallback(
    (message: string) => {
      if (announceTimeoutRef.current) {
        clearTimeout(announceTimeoutRef.current);
      }
      announce?.(message);
      announceTimeoutRef.current = setTimeout(() => {
        announce?.("");
      }, 1000);
    },
    [announce]
  );

  useEffect(() => {
    if (isActive) {
      handleActivate();
    } else {
      handleDeactivate();
    }
  }, [isActive, handleActivate, handleDeactivate]);

  useEffect(() => {
    return () => {
      if (announceTimeoutRef.current) {
        clearTimeout(announceTimeoutRef.current);
      }
    };
  }, []);

  return {
    announceMessage,
    previousActiveElement: previousActiveElement.current,
  };
}

export function createFocusTrapOptions(announce: (message: string) => void) {
  return {
    onActivate: () => announce("Galeria aberta"),
    onDeactivate: () => announce("Galeria fechada"),
    clickOutsideDeactivates: false,
    escapeDeactivates: false,
    returnFocusOnDeactivate: true,
  };
}