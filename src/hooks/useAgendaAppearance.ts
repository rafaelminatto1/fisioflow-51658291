import { useState, useCallback, useEffect, useMemo } from "react";
import { AgendaView, AgendaViewAppearance, AgendaDisplayOptions } from "@/types/agenda";

interface AgendaAppearanceState {
  global: AgendaViewAppearance;
  day?: Partial<AgendaViewAppearance>;
  week?: Partial<AgendaViewAppearance>;
  month?: Partial<AgendaViewAppearance>;
  display?: Partial<AgendaDisplayOptions>;
}

const DEFAULT_DISPLAY: AgendaDisplayOptions = {
  showDuration: true,
  showType: true,
  showPhone: false,
  nowIndicator: true,
  businessHours: true,
  hideSunday: true,
};

const DEFAULT_GLOBAL: AgendaViewAppearance = {
  cardSize: "medium",
  heightScale: 5,
  fontScale: 5,
  opacity: 100,
  timeFontScale: 5,
  typeFontScale: 5,
  paddingScale: 5,
  colorTheme: "status",
  borderRadius: "lg",
  borderStyle: "left",
  fontWeight: "extrabold",
};

const VIEW_DEFAULT_OVERRIDES: Record<AgendaView, Partial<AgendaViewAppearance>> = {
  day: {},
  week: {},
  month: { cardSize: "extra_small" },
};

export function useAgendaAppearance(view: AgendaView) {
  const [state, setState] = useState<AgendaAppearanceState>(() => {
    if (typeof window === "undefined") return { global: DEFAULT_GLOBAL };
    const saved = localStorage.getItem("agenda_appearance_v2");
    try {
      if (!saved || saved === "undefined") return { global: DEFAULT_GLOBAL };
      return JSON.parse(saved);
    } catch {
      return { global: DEFAULT_GLOBAL };
    }
  });

  useEffect(() => {
    const handler = (e: StorageEvent) => {
      if (e.key === "agenda_appearance_v2" && e.newValue) {
        try {
          setState(JSON.parse(e.newValue));
        } catch {}
      }
    };
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }, []);

  const save = useCallback((newState: AgendaAppearanceState) => {
    setState(newState);
    localStorage.setItem("agenda_appearance_v2", JSON.stringify(newState));
    window.dispatchEvent(
      new StorageEvent("storage", {
        key: "agenda_appearance_v2",
        newValue: JSON.stringify(newState),
      }),
    );
  }, []);

  const effectiveForView = useMemo(() => {
    const userOverride = state[view] || {};
    const hasUserOverride = Object.keys(userOverride).length > 0;
    const presetForView = hasUserOverride ? {} : VIEW_DEFAULT_OVERRIDES[view];

    return {
      ...DEFAULT_GLOBAL,
      ...state.global,
      ...presetForView,
      ...userOverride,
    };
  }, [state, view]);

  const display: AgendaDisplayOptions = useMemo(
    () => ({ ...DEFAULT_DISPLAY, ...state.display }),
    [state.display],
  );

  const slotHeightPx = slotHeightPxFromScale(effectiveForView.heightScale);
  const fontPercentage = 70 + (effectiveForView.fontScale - 1) * 5;

  return {
    view,
    appearance: effectiveForView,
    slotHeightPx,
    fontPercentage,
    raw: state,
    cssVariables: {
      "--agenda-card-opacity": `${effectiveForView.opacity / 100}`,
      "--agenda-slot-height": `${slotHeightPx}px`,
      "--agenda-font-scale": `${fontPercentage / 100}`,
      "--fc-timegrid-slot-height": `${slotHeightPx}px`,
      "--agenda-time-font-scale": `${0.6 + (Math.max(0, Math.min(10, effectiveForView.timeFontScale ?? 5)) / 10) * 0.8}`,
      "--agenda-type-font-scale": `${0.6 + (Math.max(0, Math.min(10, effectiveForView.typeFontScale ?? 5)) / 10) * 0.8}`,
      "--agenda-card-padding": `${0.25 + (Math.max(0, Math.min(10, effectiveForView.paddingScale ?? 5)) / 10) * 0.75}rem`,
      "--agenda-card-radius": effectiveForView.borderRadius === "none" ? "0" : effectiveForView.borderRadius === "sm" ? "0.125rem" : effectiveForView.borderRadius === "lg" ? "0.5rem" : effectiveForView.borderRadius === "full" ? "9999px" : "0.25rem", // md is default
      "--agenda-border-width": effectiveForView.borderStyle === "none" ? "0" : effectiveForView.borderStyle === "full" ? "1px" : "0",
      "--agenda-border-left-width": effectiveForView.borderStyle === "left" || effectiveForView.borderStyle === "full" ? "4px" : "0",
      "--agenda-color-theme": effectiveForView.colorTheme ?? "status",
      "--agenda-font-weight":
        effectiveForView.fontWeight === "normal"
          ? "400"
          : effectiveForView.fontWeight === "medium"
            ? "500"
            : effectiveForView.fontWeight === "semibold"
              ? "600"
              : effectiveForView.fontWeight === "bold"
                ? "700"
                : "800",
    } as React.CSSProperties,
    display,
    setDisplay: (patch: Partial<AgendaDisplayOptions>) =>
      save({ ...state, display: { ...state.display, ...patch } }),
    setCardSize: (val: any) => save({ ...state, [view]: { ...state[view], cardSize: val } }),
    setHeightScale: (val: number) =>
      save({ ...state, [view]: { ...state[view], heightScale: val } }),
    setFontScale: (val: number) => save({ ...state, [view]: { ...state[view], fontScale: val } }),
    setOpacity: (val: number) => save({ ...state, [view]: { ...state[view], opacity: val } }),
    setTimeFontScale: (val: number) =>
      save({ ...state, [view]: { ...state[view], timeFontScale: val } }),
    setTypeFontScale: (val: number) =>
      save({ ...state, [view]: { ...state[view], typeFontScale: val } }),
    setPaddingScale: (val: number) =>
      save({ ...state, [view]: { ...state[view], paddingScale: val } }),
    setColorTheme: (val: any) =>
      save({ ...state, [view]: { ...state[view], colorTheme: val } }),
    setBorderRadius: (val: any) =>
      save({ ...state, [view]: { ...state[view], borderRadius: val } }),
    setBorderStyle: (val: any) =>
      save({ ...state, [view]: { ...state[view], borderStyle: val } }),
    setFontWeight: (val: AgendaViewAppearance["fontWeight"]) =>
      save({ ...state, [view]: { ...state[view], fontWeight: val } }),
    setAll: (patch: any) => save({ ...state, [view]: { ...state[view], ...patch } }),
    applyToAllViews: (patch: any) =>
      save({
        global: { ...state.global, ...patch },
        day: {},
        week: {},
        month: {},
      }),
    resetView: () => save({ ...state, [view]: {} }),
    resetAll: () => save({ global: DEFAULT_GLOBAL, day: {}, week: {}, month: {} }),
    replaceState: (newState: AgendaAppearanceState) => save(newState),
    hasOverrideForView: !!state[view] && Object.keys(state[view] || {}).length > 0,
  };
}

/**
 * Altura de uma faixa da agenda, em px, a partir da escala 1..10.
 *
 * Os valores dobraram quando a grade passou de faixas de 15 para 30 minutos.
 * Como ha metade das linhas, dobrar a altura mantem a MESMA altura total de
 * grade (escala 5: 28 faixas x 24px = 672px, igual aos antigos 56 x 12px) —
 * ou seja, o mesmo intervalo de horas visivel sem rolar — e ao mesmo tempo
 * dobra o alvo do clique.
 *
 * Isso importa: na escala 1 a faixa tinha 8px para 15 minutos, e errar meio
 * centimetro no clique movia o agendamento em 30 minutos.
 */
export function slotHeightPxFromScale(scale: number): number {
  if (scale <= 0) return 8;
  if (scale <= 5) {
    // 1..5 -> 16..24px
    return Math.round(16 + ((scale - 1) / 4) * 8);
  }
  // 5..10 -> 24..56px
  return Math.round(24 + ((scale - 5) / 5) * 32);
}

export type UseAgendaAppearanceResult = ReturnType<typeof useAgendaAppearance>;
