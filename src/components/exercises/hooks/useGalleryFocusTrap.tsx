import { useEffect, useRef, useCallback } from "react";
import FocusTrap from "focus-trap-react";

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

  const FocusTrapWrapper = useCallback(
    ({ children }: { children: React.ReactNode }) => {
      if (!isActive) return <>{children}</>;

      return (
        <FocusTrap
          focusTrapOptions={{
            onActivate: handleActivate,
            onDeactivate: handleDeactivate,
            clickOutsideDeactivates: false,
            escapeDeactivates: false,
            returnFocusOnDeactivate: true,
          }}
        >
          {children}
        </FocusTrap>
      );
    },
    [isActive, handleActivate, handleDeactivate]
  );

  return {
    FocusTrapWrapper,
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