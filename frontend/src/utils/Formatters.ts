export function getHonorific(position: unknown) {
    return typeof position === "string" &&
        position.toLowerCase().includes("doctor")
        ? "Dr."
        : "";
}

export function getGreeting(date = new Date()) {
    const hour = date.getHours();

    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
}

export function formatDisplayDate(date = new Date()) {
    return new Intl.DateTimeFormat("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
    }).format(date);
}

export function extractStaffCode(email: unknown) {
    if (!email || typeof email !== "string") {
        return "";
    }

    return email.split("@")[0].toUpperCase();
}

export function getClinicOperationState(date = new Date()) {
    const day = date.getDay();

    if (day === 0) {
        return "closed";
    }

    const currentTime = date.getHours() * 60 + date.getMinutes();

    const openingTime = 7 * 60;
    const closingTime = 17 * 60;

    return currentTime >= openingTime && currentTime < closingTime
        ? "open"
        : "closed";
}

export interface FieldErrors {
    [key: string]: string;
}

export function getFieldErrors(error: unknown): FieldErrors {
    const errors: FieldErrors = {};

    if (!error) {
        return errors;
    }

    const data =
        typeof error === "object" ? (error as Record<string, unknown>) : null;

    if (data && Array.isArray(data.detail)) {
        for (const item of data.detail) {
            if (typeof item !== "object" || item === null) {
                continue;
            }

            const entry = item as {loc?: unknown; msg?: unknown};
            const loc = Array.isArray(entry.loc) ? entry.loc : [];
            const field = loc[loc.length - 1];
            const message =
                typeof entry.msg === "string" ? entry.msg : "Validation error";

            if (typeof field === "string" || typeof field === "number") {
                errors[String(field)] = message;
            } else {
                errors.general = message;
            }
        }

        return errors;
    }

    if (data && typeof data.detail === "string") {
        errors.general = data.detail;
        return errors;
    }

    if (error instanceof Error) {
        errors.general = error.message;
        return errors;
    }

    return errors;
}

export function getFieldErrorString(error: unknown): string {
    return Object.values(getFieldErrors(error)).join(", ");
}

export function removeEmptyValues<T extends Record<string, unknown>>(
    obj: T
): T {
    return Object.fromEntries(
        Object.entries(obj).filter(
            ([, value]) => value !== "" && value !== null && value !== undefined
        )
    ) as T;
}