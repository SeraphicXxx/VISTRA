const daysFromNow = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString();
};

export const FIT_TO_WORK_TYPE = "Fit to Work Certificate";

export const APPOINTMENT_TYPES = [
  "Medical check-up",
  "Dental cleaning",
  "Dental consultation",
  "Follow-up visit",
  FIT_TO_WORK_TYPE,
];

export const TIME_SLOTS = [
  "08:30 AM",
  "09:30 AM",
  "10:30 AM",
  "01:00 PM",
  "02:00 PM",
  "03:30 PM",
];

export const BOOKING_DAYS = Array.from({ length: 7 }, (_, i) =>
  daysFromNow(i + 1)
);
