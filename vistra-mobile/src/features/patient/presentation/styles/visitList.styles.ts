import { brand } from "@/shared/constants/theme";
import { StyleSheet } from "react-native";

export const visitListStyles = StyleSheet.create({
  content: {
    padding: 16,
    paddingBottom: 32,
    gap: 14,
  },
  panel: {
    backgroundColor: brand.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: brand.border,
    padding: 20,
  },
  panelTitle: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 18,
    color: brand.primaryDark,
  },
  panelSubtitle: {
    marginTop: 4,
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: brand.textMuted,
  },
  loader: {
    marginTop: 32,
  },
  card: {
    backgroundColor: brand.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: brand.border,
    padding: 16,
    gap: 8,
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },
  cardTitle: {
    flex: 1,
    fontFamily: "Poppins_600SemiBold",
    fontSize: 15,
    color: brand.textPrimary,
  },
  cardMeta: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    color: brand.textMuted,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: "rgba(20,184,166,0.12)",
  },
  statusText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 11,
    color: brand.primaryDark,
  },
  detailRow: {
    flexDirection: "row",
    gap: 10,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: brand.border,
  },
  detailLabel: {
    width: 92,
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    color: brand.textSecondary,
  },
  detailValue: {
    flex: 1,
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    lineHeight: 19,
    color: brand.textPrimary,
  },
  emptyCard: {
    alignItems: "center",
    paddingVertical: 24,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: brand.border,
    backgroundColor: brand.surface,
  },
  emptyTitle: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 15,
    color: brand.textPrimary,
  },
  emptyText: {
    marginTop: 4,
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    textAlign: "center",
    color: brand.textMuted,
  },
  retryButton: {
    marginTop: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: brand.primary,
  },
  retryText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 13,
    color: "#ffffff",
  },
});
