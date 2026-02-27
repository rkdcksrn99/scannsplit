/** Design tokens — dark-first premium theme */
export const T = {
  // Backgrounds
  bg: "#050506",
  surface: "#141416",
  surfaceElevated: "#1C1C1F",
  surfaceHighlight: "#28282C",

  // Borders
  border: "rgba(255,255,255,0.06)",
  borderLight: "rgba(255,255,255,0.10)",

  // Typography
  text: "#FFFFFF",
  textSecondary: "#8E8E93",
  textTertiary: "#48484A",

  // Primary (indigo family)
  primary: "#818CF8",
  primaryBold: "#6366F1",
  gradient: ["#6366F1", "#8B5CF6"] as readonly string[],

  // Semantic
  success: "#34D399",
  successBg: "rgba(52,211,153,0.12)",
  warning: "#FBBF24",
  warningBg: "rgba(251,191,36,0.12)",
  error: "#F87171",
  errorBg: "rgba(248,113,113,0.12)",

  // Radii
  r: {
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    xxl: 24,
    pill: 9999,
  },
} as const;
