import type { VitalSigns } from "./patient.sample";
import { formatDateValue } from "./ProfileSection";

const display = (value?: number | null) => (value === undefined || value === null ? "—" : value);

export default function VitalSignsTab({
  height,
  weight,
  temperature,
  heart_rate,
  spo2,
  recorded_at,
}: VitalSigns) {
  const bmi = height && weight ? (weight / Math.pow(height / 100, 2)).toFixed(1) : null;

  const stats = [
    { label: "Heart rate", value: display(heart_rate), unit: "bpm" },
    { label: "Temperature", value: display(temperature), unit: "°C" },
    { label: "SpO₂", value: display(spo2), unit: "%" },
    { label: "Weight", value: display(weight), unit: "kg" },
    { label: "Height", value: display(height), unit: "cm" },
    { label: "BMI", value: bmi ?? "—", unit: "kg/m²" },
  ];

  const recorded = formatDateValue(recorded_at, { time: true });

  return (
    <section className="rounded-2xl border border-border bg-white p-6 sm:p-7">
      <header className="flex flex-wrap items-end justify-between gap-2 border-b border-border pb-4">
        <div>
          <h2 className="text-base font-bold text-textPrimary">Latest readings</h2>
          <p className="mt-0.5 text-xs text-textMuted">Most recent check-up measurements</p>
        </div>
        <p className="text-xs text-textMuted">Recorded {recorded ?? "—"}</p>
      </header>

      <div className="grid grid-cols-2 gap-3 pt-5 md:grid-cols-3 xl:grid-cols-6">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-xl border border-border/70 bg-slate-50/60 p-4">
            <p className="text-xs font-medium text-textMuted">{stat.label}</p>
            <p className="mt-2 text-2xl font-bold text-textPrimary">
              {stat.value}
              <span className="ml-1 text-sm font-medium text-textMuted">{stat.unit}</span>
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}