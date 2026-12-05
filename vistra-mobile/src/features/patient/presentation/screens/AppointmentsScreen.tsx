import { Reveal } from "@/shared/components/Reveal";
import { AppointmentCard } from "@/features/patient/presentation/components/appointments/AppointmentCard";
import { NewAppointmentModal } from "@/features/patient/presentation/components/appointments/NewAppointmentModal";
import { Toast } from "@/features/patient/presentation/components/Toast";
import { brand } from "@/shared/constants/theme";
import {
  FILTERS,
  SORT_LABEL,
  SORT_OPTIONS,
  sortAppointments,
  type AppointmentSort,
  type Filter,
} from "@/features/patient/presentation/constants/appointmentsConfig";
import type { PatientAppointment } from "@/features/patient/domain/models/appointment";
import type { MobileAppointment } from "@/features/patient/data/api/patientService";
import type { AppointmentDraft } from "@/features/patient/domain/models/appointment";
import { appointmentsStyles as styles } from "@/features/patient/presentation/styles/appointments.styles";
import { Ionicons } from "@expo/vector-icons";
import { ActivityIndicator } from "react-native";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import {
  useCreateAppointment,
  usePatientAppointments,
} from "@/features/patient/application/hooks/usePatientOverview";

export default function AppointmentsScreen() {
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<AppointmentSort>("soonest");
  const [sortOpen, setSortOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [toast, setToast] = useState({ visible: false, message: "" });

  const { data: backendAppointments, isLoading } = usePatientAppointments();
  const createAppointment = useCreateAppointment();

  const appointments: PatientAppointment[] = (backendAppointments ?? []).map(
    (a: MobileAppointment) => ({
      id: a.id,
      type: a.type,
      doctor: a.doctor,
      date: a.date,
      time: a.time,
      status: a.status,
      reason: a.reason,
    })
  );

  const counts = useMemo<Record<Filter, number>>(
    () => ({
      all: appointments.length,
      pending: appointments.filter((a) => a.status === "pending").length,
      upcoming: appointments.filter((a) => a.status === "upcoming").length,
      completed: appointments.filter((a) => a.status === "completed").length,
    }),
    [appointments]
  );

  const visible = useMemo(() => {
    const list =
      filter === "all"
        ? appointments
        : appointments.filter((a) => a.status === filter);

    return sortAppointments(list, sort);
  }, [appointments, filter, sort]);

  const chooseSort = (next: AppointmentSort) => {
    setSort(next);
    setSortOpen(false);
  };

  const handleCreate = (draft: AppointmentDraft) => {
    createAppointment.mutate(draft, {
      onSuccess: ({ failedAttachments }) => {
        setModalOpen(false);
        setToast({
          visible: true,
          message:
            failedAttachments.length > 0
              ? `Appointment requested, but these files could not be attached: ${failedAttachments.join(", ")}.`
              : "Appointment requested. The clinic will confirm it shortly.",
        });
      },
      onError: (error) => {
        setToast({
          visible: true,
          message:
            error instanceof Error
              ? error.message
              : "Could not request the appointment. Please try again.",
        });
      },
    });
  };

  return (
    <View style={styles.safe}>
      {isLoading ? (
        <ActivityIndicator size="large" color={brand.primaryDark} />
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          onScrollBeginDrag={() => setSortOpen(false)}
        >
          <Reveal delay={0} distance={16}>
            <View style={styles.headerRow}>
              <View style={styles.titleBlock}>
                <Text style={styles.title}>Appointments</Text>
                <Text style={styles.subtitle}>
                  Track your pending, upcoming, and past visits
                </Text>
              </View>
              <Pressable
                onPress={() => {
                  setSortOpen(false);
                  setModalOpen(true);
                }}
                style={({ pressed }) => (pressed ? styles.pressed : undefined)}
              >
                <View style={styles.newButton}>
                  <Ionicons name="add" size={16} color="#ffffff" />
                  <Text style={styles.newButtonText}>New</Text>
                </View>
              </Pressable>
            </View>
          </Reveal>

          <Reveal delay={120} distance={16}>
            <View style={styles.segmented}>
              {FILTERS.map((item) => {
                const active = filter === item.key;

                return (
                  <Pressable
                    key={item.key}
                    onPress={() => {
                      setFilter(item.key);
                      setSortOpen(false);
                    }}
                    style={[styles.segment, active && styles.segmentActive]}
                  >
                    <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                      {item.label}
                    </Text>
                    <Text style={styles.segmentCount}>{counts[item.key]}</Text>
                  </Pressable>
                );
              })}
            </View>
          </Reveal>

          <Reveal delay={180} distance={16} style={{ zIndex: 10 }}>
            <View style={styles.toolbar}>
              <Text style={styles.count}>{visible.length} appointments</Text>

              <View style={styles.sortWrap}>
                <Pressable
                  onPress={() => setSortOpen((open) => !open)}
                  style={({ pressed }) => (pressed ? styles.pressed : undefined)}
                >
                  <View style={styles.sortButton}>
                    <Text style={styles.sortText}>Sort: {SORT_LABEL[sort]}</Text>
                    <Ionicons
                      name={sortOpen ? "chevron-up" : "chevron-down"}
                      size={14}
                      color={brand.primaryDark}
                    />
                  </View>
                </Pressable>

                {sortOpen && (
                  <View style={styles.sortMenu}>
                    {SORT_OPTIONS.map((option) => {
                      const active = option.key === sort;

                      return (
                        <Pressable
                          key={option.key}
                          onPress={() => chooseSort(option.key)}
                          style={({ pressed }) => [
                            styles.sortOption,
                            active && styles.sortOptionActive,
                            pressed && styles.pressed,
                          ]}
                        >
                          <Text
                            style={[
                              styles.sortOptionText,
                              active && styles.sortOptionTextActive,
                            ]}
                          >
                            {option.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                )}
              </View>
            </View>
          </Reveal>

          <View style={styles.list}>
            {visible.length > 0 ? (
              visible.map((appointment, index) => (
                <Reveal key={appointment.id} delay={240 + index * 90} distance={18}>
                  <AppointmentCard appointment={appointment} />
                </Reveal>
              ))
            ) : (
              <Reveal delay={240} distance={16}>
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyTitle}>No appointments here</Text>
                  <Text style={styles.emptyText}>
                    Tap New to request your next visit.
                  </Text>
                </View>
              </Reveal>
            )}
          </View>

          <Toast
            message={toast.message}
            visible={toast.visible}
            onHide={() => setToast((current) => ({ ...current, visible: false }))}
          />
        </ScrollView>
      )}
      <NewAppointmentModal
        visible={modalOpen}
        onClose={() => setModalOpen(false)}
        isSubmitting={createAppointment.isPending}
        onSubmit={handleCreate}
      />
    </View>
  );
}
