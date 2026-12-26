import type { ReactNode } from "react";

export const isFilled = (value: unknown) =>
  value !== undefined && value !== null && String(value).trim() !== "";

export function formatDateValue(
  value?: string | null,
  options: { time?: boolean } = {},
): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-PH", {
    timeZone: "Asia/Manila",
    dateStyle: "long",
    ...(options.time ? { timeStyle: "short" } : {}),
  });
}

export function Field({ label, value }: { label: string; value?: string | number | null }) {
  const empty = !isFilled(value);

  return (
    <div className="border-b border-border/70 py-4">
      <dt className="text-xs font-medium text-textMuted">{label}</dt>
      <dd
        className={`mt-1 text-[15px] ${
          empty ? "text-textMuted" : "font-semibold text-textPrimary"
        }`}
      >
        {empty ? "Not added" : value}
      </dd>
    </div>
  );
}

const COLUMN_CLASSES = {
  1: "",
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-2 xl:grid-cols-3",
} as const;

export function Section({
  title,
  description,
  onEdit,
  columns = 3,
  children,
}: {
  title: string;
  description?: string;
  onEdit?: () => void;
  columns?: 1 | 2 | 3;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-border bg-white p-6 sm:p-7">
      <header className="flex items-start justify-between gap-4 border-b border-border pb-4">
        <div>
          <h2 className="text-base font-bold text-textPrimary">{title}</h2>
          {description && <p className="mt-0.5 text-xs text-textMuted">{description}</p>}
        </div>
        {onEdit && (
          <button
            type="button"
            onClick={onEdit}
            className="text-sm font-semibold text-primaryDark transition-colors hover:text-primary"
          >
            Edit
          </button>
        )}
      </header>
      <dl className={`grid grid-cols-1 gap-x-8 ${COLUMN_CLASSES[columns]}`}>{children}</dl>
    </section>
  );
}