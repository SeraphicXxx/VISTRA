import type { BackendVitalSigns } from "./patient.service";

export interface VistraVitalsQR {
    type: "VISTRA_VITALS";
    version: string;
    generatedAt: string;
    measurements: {
        height?: { value: number; unit: string };
        weight?: { value: number; unit: string };
        temperature?: { value: number; unit: string };
        heartRate?: { value: number; unit: string };
        spo2?: { value: number; unit: string };
    };
}

export interface VitalSigns {
    recordedAt: string;
    heartRate?: number;
    temperature?: number;
    spo2?: number;
    weight?: number;
    height?: number;
}

/**
 * Validate and parse a VISTRA_VITALS QR payload.
 * Throws if the payload is malformed or has an unsupported version.
 */
export function parseVitalsQr(payload: unknown): VistraVitalsQR {
    if (!payload || typeof payload !== "object") {
        throw new Error("Invalid QR payload: expected a JSON object");
    }

    const p = payload as Record<string, unknown>;

    if (p.type !== "VISTRA_VITALS") {
        throw new Error("Invalid VISTRA vitals payload type");
    }

    if (!p.version || typeof p.version !== "string") {
        throw new Error("Missing QR version");
    }

    // Version 1.0 is the only supported version. Reject unknown versions
    // so malformed or future kiosk data cannot silently enter patient records.
    if (p.version !== "1.0") {
        throw new Error(`Unsupported VISTRA vitals QR version: ${p.version}`);
    }

    if (!p.generatedAt || typeof p.generatedAt !== "string") {
        throw new Error("Missing generatedAt timestamp");
    }

    const measurements = p.measurements;
    if (!measurements || typeof measurements !== "object") {
        throw new Error("Missing measurements");
    }

    return p as unknown as VistraVitalsQR;
}

/**
 * Map a validated VISTRA_VITALS QR payload to the application's VitalSigns model.
 */
export function mapVistraVitalsToVitalSigns(
    payload: VistraVitalsQR,
): VitalSigns {
    return {
        recordedAt: payload.generatedAt,
        heartRate: payload.measurements.heartRate?.value,
        temperature: payload.measurements.temperature?.value,
        spo2: payload.measurements.spo2?.value,
        weight: payload.measurements.weight?.value,
        height: payload.measurements.height?.value,
    };
}

/**
 * Map a backend vital signs row to the application's VitalSigns model.
 */
export function mapBackendVitalSignsToVitalSigns(
    record: BackendVitalSigns,
): VitalSigns {
    return {
        recordedAt: record.recorded_at,
        heartRate: record.heart_rate ?? undefined,
        temperature: record.temperature ?? undefined,
        spo2: record.spo2 ?? undefined,
        weight: record.weight ?? undefined,
        height: record.height ?? undefined,
    };
}
