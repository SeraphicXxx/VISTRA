export type AuditActionType = "INSERT" | "UPDATE" | "DELETE";

export interface AuditLogEntry {
    id: string;
    table_name: string;
    record_id: string;
    action_type: AuditActionType;
    old_data: Record<string, unknown> | null;
    new_data: Record<string, unknown> | null;
    changed_by: string | null;
    batch_id: string | null;
    created_at: string;
}

export interface AuditLogResponse {
    success: boolean;
    data: AuditLogEntry[];
    count: number;
}

export interface AuditLogFilters {
    table_name?: string;
    record_id?: string;
    changed_by?: string;
    batch_id?: string;
    action_type?: AuditActionType;
    page?: number;
    page_size?: number;
}

export const ACTION_TYPE_META: Record<AuditActionType, { label: string; tone: string }> = {
    INSERT: { label: "Created", tone: "bg-primary/10 text-primary" },
    UPDATE: { label: "Updated", tone: "bg-primary/10 text-primary" },
    DELETE: { label: "Deleted", tone: "bg-danger/10 text-danger" },
};
