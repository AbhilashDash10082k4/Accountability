import { StyleSheet } from "react-native";

export const colors = {
  bg: "#0b1018",
  sidebar: "#0d131d",
  panel: "#111a27",
  panelElevated: "#172334",
  inputBg: "#0d1622",
  border: "#253143",
  borderSubtle: "#202938",
  borderActive: "#5485c6",
  text: "#e9edf5",
  textSecondary: "#9ba8bb",
  textMuted: "#78889d",
  eyebrow: "#718198",
  accent: "#5b91e8",
  accentLight: "#8eb8f2",
  accentBright: "#a7ccff",
  success: "#51c88c",
  successBg: "#16382d",
  successText: "#75d2a8",
  sessionBg: "#10271f",
  sessionBorder: "#28533f",
  sessionText: "#8de0b5",
  amberBg: "#3a2d1d",
  amberText: "#edbf73",
  blueBg: "#1b304d",
  blueText: "#90bcf4",
  redBg: "#402627",
  redText: "#ee9292",
  p0: "#e87979",
  p1: "#e5ad5f",
  p2: "#71a8ef",
  p3: "#77859b",
} as const;

export function priorityColor(priority: string): string {
  if (priority === "P0") return colors.p0;
  if (priority === "P1") return colors.p1;
  if (priority === "P2") return colors.p2;
  return colors.p3;
}

export type PillTone = "muted" | "green" | "amber" | "blue" | "red";

export function pillColors(tone: PillTone): { bg: string; fg: string } {
  switch (tone) {
    case "green": return { bg: colors.successBg, fg: colors.successText };
    case "amber": return { bg: colors.amberBg, fg: colors.amberText };
    case "blue": return { bg: colors.blueBg, fg: colors.blueText };
    case "red": return { bg: colors.redBg, fg: colors.redText };
    default: return { bg: colors.border, fg: "#aab7c8" };
  }
}

export function formatMinutes(minutes: number): string {
  if (!minutes) return "—";
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  return hours ? `${hours}h ${remaining ? `${remaining}m` : ""}`.trim() : `${remaining}m`;
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return [hours, minutes, secs].map((v) => String(v).padStart(2, "0")).join(":");
}

export function todayLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function prettyDate(value: string | null | undefined): string {
  if (!value) return "No target date";
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  return new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" }).format(date);
}

export const ui = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  scrollContent: { padding: 16, paddingBottom: 120, gap: 14 },
  panel: {
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 13,
    padding: 16,
  },
  eyebrow: {
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1.5,
    color: colors.eyebrow,
    textTransform: "uppercase",
  },
  h2: { fontSize: 17, fontWeight: "700", color: colors.text, marginTop: 4 },
  subcopy: { fontSize: 11, color: colors.textSecondary, lineHeight: 17, marginTop: 4 },
  btnPrimary: {
    backgroundColor: colors.accent,
    borderRadius: 8,
    paddingHorizontal: 13,
    paddingVertical: 9,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  btnPrimaryText: { color: "#ffffff", fontSize: 12, fontWeight: "600" },
  btnSecondary: {
    backgroundColor: "#182435",
    borderWidth: 1,
    borderColor: "#2b3d54",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  btnSecondaryText: { color: "#c4d0e0", fontSize: 12, fontWeight: "600" },
  iconBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#29364a",
    backgroundColor: "#121c2a",
    alignItems: "center",
    justifyContent: "center",
  },
  iconBtnSmall: {
    width: 28,
    height: 28,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: "#29364a",
    backgroundColor: "#121c2a",
    alignItems: "center",
    justifyContent: "center",
  },
  input: {
    backgroundColor: colors.inputBg,
    borderWidth: 1,
    borderColor: "#2a394d",
    borderRadius: 8,
    paddingHorizontal: 11,
    paddingVertical: 9,
    color: colors.text,
    fontSize: 13,
  },
  label: { fontSize: 11, fontWeight: "600", color: "#aab7c8", marginBottom: 6 },
});
