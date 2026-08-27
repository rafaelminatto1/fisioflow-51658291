export const clinicalColors = {
  primary: {
    50: "#EFF6FF",
    100: "#DBEAFE",
    200: "#BFDBFE",
    300: "#93C5FD",
    400: "#60A5FA",
    500: "#2563EB",
    600: "#1D4ED8",
    700: "#1E40AF",
    800: "#1E3A8A",
    900: "#172554",
  },
  success: {
    50: "#ECFDF5",
    100: "#D1FAE5",
    200: "#A7F3D0",
    300: "#6EE7B7",
    400: "#34D399",
    500: "#059669",
    600: "#047857",
    700: "#065F46",
    800: "#064E3B",
    900: "#022C22",
  },
  warning: {
    50: "#FFFBEB",
    100: "#FEF3C7",
    200: "#FDE68A",
    300: "#FCD34D",
    400: "#FBBF24",
    500: "#D97706",
    600: "#B45309",
    700: "#92400E",
    800: "#78350F",
    900: "#451A03",
  },
  neutral: {
    50: "#F8FAFC",
    100: "#F1F5F9",
    200: "#E2E8F0",
    300: "#CBD5E1",
    400: "#94A3B8",
    500: "#64748B",
    600: "#475569",
    700: "#334155",
    800: "#1E293B",
    900: "#0F172A",
  },
} as const;

export const clinicalSpacing = {
  0: "0",
  1: "4px",
  2: "8px",
  3: "12px",
  4: "16px",
  5: "20px",
  6: "24px",
  8: "32px",
  10: "40px",
  12: "48px",
  16: "64px",
  20: "80px",
  24: "96px",
} as const;

export const clinicalTypography = {
  fontFamilies: {
    ui: "WorkSans, system-ui, sans-serif",
    callout: "YoungSerif, Georgia, serif",
    data: "Tektur, \"SF Mono\", monospace",
  },
  fontSizes: {
    xs: "11px",
    sm: "13px",
    base: "15px",
    lg: "18px",
    xl: "24px",
    "2xl": "32px",
    "3xl": "40px",
    "4xl": "48px",
  },
  fontWeights: {
    normal: 400,
    medium: 500,
    semibold: 600,
    bold: 700,
  },
  lineHeights: {
    tight: 1.2,
    normal: 1.5,
    relaxed: 1.75,
  },
  letterSpacings: {
    tight: "-0.02em",
    normal: "0",
    wide: "0.02em",
  },
} as const;

export const clinicalMotion = {
  durations: {
    micro: "150ms",
    standard: "300ms",
    macro: "500ms",
    spring: "600ms",
  },
  easings: {
    clinical: "cubic-bezier(0.4, 0, 0.2, 1)",
    spring: "cubic-bezier(0.34, 1.56, 0.64, 1)",
    easeOut: "cubic-bezier(0, 0, 0.2, 1)",
    easeInOut: "cubic-bezier(0.4, 0, 0.2, 1)",
  },
} as const;

export const clinicalBorderRadius = {
  none: "0",
  sm: "4px",
  md: "8px",
  lg: "12px",
  xl: "16px",
  full: "9999px",
} as const;

export const clinicalShadows = {
  none: "none",
  sm: "0 1px 2px 0 rgb(0 0 0 / 0.05)",
  md: "0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)",
  lg: "0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)",
  xl: "0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)",
  inner: "inset 0 2px 4px 0 rgb(0 0 0 / 0.05)",
  focus: "0 0 0 2px #2563EB, 0 0 0 4px #DBEAFE",
} as const;

export const clinicalZIndex = {
  base: 0,
  dropdown: 100,
  sticky: 200,
  modal: 300,
  popover: 400,
  tooltip: 500,
  toast: 600,
  lightbox: 1000,
} as const;

export type ClinicalColorScale = typeof clinicalColors.primary;
export type ClinicalSpacing = typeof clinicalSpacing;
export type ClinicalTypography = typeof clinicalTypography;
export type ClinicalMotion = typeof clinicalMotion;

export function generateClinicalCSSVariables(): string {
  const cssVars: string[] = [];

  cssVars.push(":root {");

  Object.entries(clinicalColors).forEach(([colorName, scale]) => {
    Object.entries(scale).forEach(([shade, value]) => {
      cssVars.push(`  --color-${colorName}-${shade}: ${value};`);
    });
  });

  Object.entries(clinicalSpacing).forEach(([key, value]) => {
    cssVars.push(`  --spacing-${key}: ${value};`);
  });

  Object.entries(clinicalTypography.fontSizes).forEach(([key, value]) => {
    cssVars.push(`  --font-size-${key}: ${value};`);
  });

  Object.entries(clinicalTypography.fontWeights).forEach(([key, value]) => {
    cssVars.push(`  --font-weight-${key}: ${value};`);
  });

  Object.entries(clinicalTypography.lineHeights).forEach(([key, value]) => {
    cssVars.push(`  --line-height-${key}: ${value};`);
  });

  Object.entries(clinicalTypography.letterSpacings).forEach(([key, value]) => {
    cssVars.push(`  --letter-spacing-${key}: ${value};`);
  });

  Object.entries(clinicalMotion.durations).forEach(([key, value]) => {
    cssVars.push(`  --duration-${key}: ${value};`);
  });

  Object.entries(clinicalMotion.easings).forEach(([key, value]) => {
    cssVars.push(`  --easing-${key}: ${value};`);
  });

  Object.entries(clinicalBorderRadius).forEach(([key, value]) => {
    cssVars.push(`  --radius-${key}: ${value};`);
  });

  Object.entries(clinicalShadows).forEach(([key, value]) => {
    cssVars.push(`  --shadow-${key}: ${value};`);
  });

  Object.entries(clinicalZIndex).forEach(([key, value]) => {
    cssVars.push(`  --z-${key}: ${value};`);
  });

  cssVars.push("}");

  return cssVars.join("\n");
}

export function applyClinicalTokensToRoot(root: HTMLElement = document.documentElement): void {
  const cssVars = generateClinicalCSSVariables();
  const style = document.createElement("style");
  style.id = "clinical-tokens";
  style.textContent = cssVars;
  root.appendChild(style);
}

export function getClinicalColor(color: keyof typeof clinicalColors, shade: keyof ClinicalColorScale = 500): string {
  return clinicalColors[color]?.[shade] ?? clinicalColors.primary[500];
}

export function getClinicalSpacing(key: keyof ClinicalSpacing): string {
  return clinicalSpacing[key] ?? "0";
}

export function getClinicalFontSize(key: keyof typeof clinicalTypography.fontSizes): string {
  return clinicalTypography.fontSizes[key] ?? clinicalTypography.fontSizes.base;
}