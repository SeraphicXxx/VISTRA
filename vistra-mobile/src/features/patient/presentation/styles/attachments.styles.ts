import { brand } from "@/shared/constants/theme";
import { StyleSheet } from "react-native";

/** A downloaded attachment row, shared by appointment detail and results. */
export const attachmentStyles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: brand.border,
    backgroundColor: "#ffffff",
  },
  body: {
    flex: 1,
    gap: 2,
  },
  name: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 13,
    color: brand.textPrimary,
  },
  meta: {
    fontFamily: "Inter_400Regular",
    fontSize: 11,
    color: brand.textMuted,
  },
});
