/**
 * Converts a booking day and a display time slot (e.g. "02:00 PM")
 * into the ISO range expected by POST /appointments/.
 */
export function toScheduledRange(dayIso: string, slot: string) {
  const day = new Date(dayIso);
  const [clock, meridiem] = slot.split(" ");
  const [hours, minutes] = clock.split(":").map(Number);

  let hour = hours;
  if (meridiem === "PM" && hour !== 12) hour += 12;
  if (meridiem === "AM" && hour === 12) hour = 0;

  const start = new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
    hour,
    minutes,
    0,
    0
  );

  const end = new Date(start.getTime() + 30 * 60 * 1000);

  return {
    scheduled_start: start.toISOString(),
    scheduled_end: end.toISOString(),
  };
}
