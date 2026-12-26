import type { PersonalInfo } from "./patient.sample";
import { ID_LABELS } from "/@/components/ProfileShared";
import { Field, Section, isFilled as filled, formatDateValue } from "./ProfileSection";

export default function PersonalTab({
  name,
  classification,
  patient_id,
  birthday,
  age,
  sex,
  civil_status,
  mobile_number,
  address,
  barangay,
  emergency_name,
  emergency_relation,
  emergency_phone,
  course,
  school_year,
  department,
  person_type,
  onEdit,
}: PersonalInfo & { onEdit?: () => void }) {
  const groups = [
    {
      label: "Basic details",
      complete: [name, birthday, sex, civil_status].every(filled),
    },
    { label: "Contact number", complete: filled(mobile_number) },
    { label: "Residential address", complete: filled(address) && filled(barangay) },
    { label: "Emergency contact", complete: filled(emergency_name) && filled(emergency_phone) },
  ];

  const completeCount = groups.filter((group) => group.complete).length;
  const percent = Math.round((completeCount / groups.length) * 100);
  const missing = groups.length - completeCount;

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <div className="space-y-5 lg:col-span-2">
        <Section title="Personal information" description="Basic details on file with the clinic" onEdit={onEdit}>
          <Field label="Full name" value={name} />
          <Field label={ID_LABELS[classification]} value={patient_id} />
          <Field label="Birthday" value={formatDateValue(birthday)} />
          <Field label="Age" value={age || null} />
          <Field label="Sex" value={sex} />
          <Field label="Civil status" value={civil_status} />
          <Field label="Mobile number" value={mobile_number} />
        </Section>

        <Section title="Residential address" description="Where you currently live" onEdit={onEdit}>
          <Field label="Address" value={address} />
          <Field label="Barangay" value={barangay} />
        </Section>

        <Section title="Emergency contact" description="Who we can reach in an emergency" onEdit={onEdit}>
          <Field label="Contact name" value={emergency_name} />
          <Field label="Relationship" value={emergency_relation} />
          <Field label="Contact phone" value={emergency_phone} />
        </Section>

        {classification === "student" && (
          <Section title="Enrollment details" onEdit={onEdit}>
            <Field label="Course" value={course} />
            <Field label="Year level" value={school_year} />
            <Field label="Department" value={department} />
          </Section>
        )}

        {classification === "faculty" && (
          <Section title="Employment details" onEdit={onEdit}>
            <Field label="Department" value={department} />
            <Field label="Classification" value={person_type ?? classification} />
          </Section>
        )}
      </div>

      <aside className="space-y-5">
        <section className="rounded-2xl border border-border bg-white p-6">
          <h2 className="text-base font-bold text-textPrimary">Profile completeness</h2>
          <p className="mt-0.5 text-xs text-textMuted">Complete these before your next visit</p>

          <div className="mt-5 flex items-center gap-5">
            <div
              className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full"
              style={{
                background: `conic-gradient(#14b8a6 ${percent}%, #e6f3f0 ${percent}% 100%)`,
              }}
            >
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-lg font-bold text-primaryDark">
                {percent}%
              </div>
            </div>
            <p className="text-sm text-textSecondary">
              {missing === 0
                ? "Your profile is complete."
                : `${missing} ${missing === 1 ? "section" : "sections"} still missing.`}
            </p>
          </div>

          <ul className="mt-5 divide-y divide-border/70 border-t border-border">
            {groups.map((group) => (
              <li key={group.label} className="flex items-center justify-between py-3 text-sm text-textSecondary">
                <span>{group.label}</span>
                <span className={`text-xs font-semibold ${group.complete ? "text-primaryDark" : "text-textMuted"}`}>
                  {group.complete ? "Complete" : "Add"}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl bg-primaryDark p-6 text-white">
          <h3 className="text-base font-bold">Keep your record current</h3>
          <p className="mt-2 text-sm leading-relaxed text-white/85">
            Accurate details help the clinic serve you faster at check-in.
          </p>
        </section>
      </aside>
    </div>
  );
}