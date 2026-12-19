import type {
  AccentColorKey,
  AuditBadgeType,
  ColorOverrides,
  KpiAccentKey,
  ThemeMode,
} from "../types.js";

export const SVG_WIDTH = 880;
export const CARD_RADIUS = 8;
export const MONO_FONT =
  "'JetBrains Mono', 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace";
export const SANS_FONT =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans', Helvetica, Arial, sans-serif";

export interface ThemeTokens {
  mode: ThemeMode;
  bgCanvas: string;
  bgCard: string;
  bgSubtle: string;
  border: string;
  borderMuted: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  crimson: string;
  emerald: string;
  amber: string;
  cyan: string;
  teal: string;
  indigo: string;
  violet: string;
  orange: string;
  crimsonSoft: string;
  emeraldSoft: string;
  amberSoft: string;
  cyanSoft: string;
  tealSoft: string;
  indigoSoft: string;
  violetSoft: string;
  orangeSoft: string;
  circuitInactive: string;
}

export const THEME_TOKENS: Record<ThemeMode, ThemeTokens> = {
  dark: {
    mode: "dark",
    bgCanvas: "#0D1117",
    bgCard: "#161B22",
    bgSubtle: "#1C2128",
    border: "#30363D",
    borderMuted: "#21262D",
    textPrimary: "#E6EDF3",
    textSecondary: "#8B949E",
    textMuted: "#6E7681",
    crimson: "#F85149",
    emerald: "#3FB950",
    amber: "#D29922",
    cyan: "#58A6FF",
    teal: "#2DD4BF",
    indigo: "#818CF8",
    violet: "#A78BFA",
    orange: "#FB923C",
    crimsonSoft: "rgba(248, 81, 73, 0.16)",
    emeraldSoft: "rgba(63, 185, 80, 0.16)",
    amberSoft: "rgba(210, 153, 34, 0.16)",
    cyanSoft: "rgba(88, 166, 255, 0.16)",
    tealSoft: "rgba(45, 212, 191, 0.16)",
    indigoSoft: "rgba(129, 140, 248, 0.16)",
    violetSoft: "rgba(167, 139, 250, 0.16)",
    orangeSoft: "rgba(251, 146, 60, 0.16)",
    circuitInactive: "#21262D",
  },
  light: {
    mode: "light",
    bgCanvas: "#FFFFFF",
    bgCard: "#F6F8FA",
    bgSubtle: "#EAEEF2",
    border: "#D0D7DE",
    borderMuted: "#D8DEE4",
    textPrimary: "#1F2328",
    textSecondary: "#57606A",
    textMuted: "#6E7781",
    crimson: "#F85149",
    emerald: "#3FB950",
    amber: "#D29922",
    cyan: "#58A6FF",
    teal: "#0D9488",
    indigo: "#4F46E5",
    violet: "#7C3AED",
    orange: "#EA580C",
    crimsonSoft: "rgba(248, 81, 73, 0.14)",
    emeraldSoft: "rgba(63, 185, 80, 0.14)",
    amberSoft: "rgba(210, 153, 34, 0.15)",
    cyanSoft: "rgba(88, 166, 255, 0.15)",
    tealSoft: "rgba(13, 148, 136, 0.14)",
    indigoSoft: "rgba(79, 70, 229, 0.14)",
    violetSoft: "rgba(124, 58, 237, 0.14)",
    orangeSoft: "rgba(234, 88, 12, 0.14)",
    circuitInactive: "#E6EAEF",
  },
};

function parseHexRgb(hex: string): [number, number, number] | null {
  const clean = hex.replace(/^#/, "");
  if (clean.length !== 6) return null;
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  if ([r, g, b].some((v) => Number.isNaN(v))) return null;
  return [r, g, b];
}

function hexToRgba(hex: string, alpha: number): string {
  const rgb = parseHexRgb(hex);
  if (!rgb) return `rgba(63, 185, 80, ${alpha})`;
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
}

function mixHex(hexA: string, hexB: string, weightB: number): string {
  const a = parseHexRgb(hexA);
  const b = parseHexRgb(hexB);
  if (!a || !b) return hexA;
  const wA = 1 - weightB;
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, "0")
      .toUpperCase();
  return `#${toHex(a[0] * wA + b[0] * weightB)}${toHex(a[1] * wA + b[1] * weightB)}${toHex(a[2] * wA + b[2] * weightB)}`;
}

export function getTheme(
  mode: ThemeMode,
  overrides?: ColorOverrides
): ThemeTokens {
  const base = THEME_TOKENS[mode];
  if (!overrides) return base;

  const alpha = mode === "dark" ? 0.16 : 0.14;
  const emerald = overrides.emerald ?? base.emerald;
  const cyan = overrides.cyan ?? base.cyan;
  const amber = overrides.amber ?? base.amber;
  const crimson = overrides.crimson ?? base.crimson;

  // Derive extended KPI accents from overridden primary palette so presets
  // (e.g. Mono, Nord, Tokyo, Catppuccin) apply consistently across all cards.
  const teal =
    overrides.emerald || overrides.cyan
      ? mixHex(emerald, cyan, 0.5)
      : base.teal;
  const indigo =
    overrides.cyan || overrides.crimson
      ? mixHex(cyan, crimson, 0.35)
      : base.indigo;
  const violet =
    overrides.cyan || overrides.crimson
      ? mixHex(cyan, crimson, 0.65)
      : base.violet;
  const orange =
    overrides.amber || overrides.crimson
      ? mixHex(amber, crimson, 0.5)
      : base.orange;

  return {
    ...base,
    ...(overrides.emerald
      ? { emerald, emeraldSoft: hexToRgba(emerald, alpha) }
      : {}),
    ...(overrides.cyan ? { cyan, cyanSoft: hexToRgba(cyan, alpha) } : {}),
    ...(overrides.amber ? { amber, amberSoft: hexToRgba(amber, alpha) } : {}),
    ...(overrides.crimson
      ? { crimson, crimsonSoft: hexToRgba(crimson, alpha) }
      : {}),
    ...(overrides.emerald || overrides.cyan
      ? { teal, tealSoft: hexToRgba(teal, alpha) }
      : {}),
    ...(overrides.cyan || overrides.crimson
      ? {
          indigo,
          indigoSoft: hexToRgba(indigo, alpha),
          violet,
          violetSoft: hexToRgba(violet, alpha),
        }
      : {}),
    ...(overrides.amber || overrides.crimson
      ? { orange, orangeSoft: hexToRgba(orange, alpha) }
      : {}),
  };
}

export function getAccentColor(
  theme: ThemeTokens,
  accent: KpiAccentKey
): { fg: string; bg: string } {
  switch (accent) {
    case "emerald":
      return { fg: theme.emerald, bg: theme.emeraldSoft };
    case "cyan":
      return { fg: theme.cyan, bg: theme.cyanSoft };
    case "amber":
      return { fg: theme.amber, bg: theme.amberSoft };
    case "crimson":
      return { fg: theme.crimson, bg: theme.crimsonSoft };
    case "teal":
      return { fg: theme.teal, bg: theme.tealSoft };
    case "indigo":
      return { fg: theme.indigo, bg: theme.indigoSoft };
    case "violet":
      return { fg: theme.violet, bg: theme.violetSoft };
    case "orange":
      return { fg: theme.orange, bg: theme.orangeSoft };
  }
}

export function getBadgeColors(
  theme: ThemeTokens,
  badge: AuditBadgeType,
  customBadgeColors?: Record<string, AccentColorKey>
): { fg: string; bg: string } {
  const customAccent = customBadgeColors?.[badge.toUpperCase()];
  if (customAccent) {
    return getAccentColor(theme, customAccent);
  }

  switch (badge) {
    case "REVIEW":
    case "RELEASE":
      return { fg: theme.emerald, bg: theme.emeraldSoft };
    case "FIX":
    case "SECURITY":
      return { fg: theme.crimson, bg: theme.crimsonSoft };
    case "REFACTOR":
    case "HARDEN":
      return { fg: theme.amber, bg: theme.amberSoft };
    case "ADR":
      return { fg: theme.cyan, bg: theme.cyanSoft };
    default:
      return { fg: theme.cyan, bg: theme.cyanSoft };
  }
}
