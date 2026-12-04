import { Reveal } from "@/shared/components/Reveal";
import { brand } from "@/shared/constants/theme";
import { visitListStyles as styles } from "@/features/patient/presentation/styles/visitList.styles";
import { formatDate } from "@/shared/utilities/dates";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";

export interface VisitListItem {
  id: string;
  date: string;
  title: string;
  provider: string;
  type?: string | null;
  status?: string | null;
  details: { label: string; value: string }[];
}

interface VisitListProps {
  title: string;
  subtitle: string;
  visits: VisitListItem[];
  isLoading: boolean;
  error: Error | null;
  onRetry: () => void;
  emptyText: string;
}

const statusLabel = (status: string) =>
  status
    .split(/[-_]/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");

export function VisitList({
  title,
  subtitle,
  visits,
  isLoading,
  error,
  onRetry,
  emptyText,
}: VisitListProps) {
  return (
    <ScrollView
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <Reveal delay={0} distance={16}>
        <View style={styles.panel}>
          <Text style={styles.panelTitle}>{title}</Text>
          <Text style={styles.panelSubtitle}>{subtitle}</Text>
        </View>
      </Reveal>

      {isLoading ? (
        <ActivityIndicator
          size="large"
          color={brand.primaryDark}
          style={styles.loader}
        />
      ) : error ? (
        <Reveal delay={80} distance={16}>
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Couldn&apos;t load records</Text>
            <Text style={styles.emptyText}>{error.message}</Text>
            <Pressable
              onPress={onRetry}
              accessibilityRole="button"
              style={styles.retryButton}
            >
              <Text style={styles.retryText}>Try again</Text>
            </Pressable>
          </View>
        </Reveal>
      ) : visits.length === 0 ? (
        <Reveal delay={80} distance={16}>
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No records yet</Text>
            <Text style={styles.emptyText}>{emptyText}</Text>
          </View>
        </Reveal>
      ) : (
        visits.map((visit, index) => (
          <Reveal key={visit.id} delay={80 + index * 70} distance={16}>
            <View style={styles.card}>
              <View style={styles.cardTop}>
                <Text style={styles.cardTitle} numberOfLines={2}>
                  {visit.title}
                </Text>
                {visit.status ? (
                  <View style={styles.statusPill}>
                    <Text style={styles.statusText}>
                      {statusLabel(visit.status)}
                    </Text>
                  </View>
                ) : null}
              </View>

              <Text style={styles.cardMeta}>
                {formatDate(visit.date)} · {visit.provider}
                {visit.type ? ` · ${visit.type}` : ""}
              </Text>

              {visit.details
                .filter((detail) => detail.value && detail.value !== "—")
                .map((detail) => (
                  <View key={detail.label} style={styles.detailRow}>
                    <Text style={styles.detailLabel}>{detail.label}</Text>
                    <Text style={styles.detailValue}>{detail.value}</Text>
                  </View>
                ))}
            </View>
          </Reveal>
        ))
      )}
    </ScrollView>
  );
}
