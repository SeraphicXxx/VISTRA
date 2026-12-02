import { useCallback, useMemo, useState } from "react";
import { DefaultTablePreset } from "/@/components/table/TableDesignPreset";
import { Column } from "/@/components/table/Table";
import { avatarColor } from "/@/components/avatar";
import {
    AuditLogEntry,
    AuditActionType,
    ACTION_TYPE_META,
} from "/@/api/schema/AuditSchema";
import { fetchAuditLogs } from "/@/api/audit.api";

const PAGE_SIZE = 10;

function formatTime(iso: string): string {
    return new Date(iso).toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short" });
}

function ActionBadge({ action_type }: { action_type: AuditActionType }) {
    const meta = ACTION_TYPE_META[action_type];
    return (
        <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${meta.tone}`}>
            {meta.label}
        </span>
    );
}

function shortId(uuid: string | null): string {
    if (!uuid) return "System";
    return `${uuid.slice(0, 8)}…`;
}

export function ActivityLogsPage() {
    const [logs, setLogs] = useState<AuditLogEntry[]>([]);
    const [totalCount, setTotalCount] = useState(0);
    const [isLoading, setIsLoading] = useState(false);
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState("");

    const loadLogs = useCallback(async (
        nextSearch: string,
        filters: Record<string, string | null>,
        nextPage: number,
        pageSize: number
    ) => {
        setIsLoading(true);
        try {
            const offset = (nextPage - 1) * pageSize;
            const params: Record<string, string | number> = {
                limit: pageSize,
                offset,
            };

            // Pass through relevant backend filter keys
            const relevantKeys = ["table_name", "record_id", "changed_by", "batch_id", "action_type"];
            for (const key of relevantKeys) {
                const val = filters[key];
                if (val != null && val !== "") {
                    params[key] = val as string;
                }
            }

            // Use search text as record_id filter (backend supports record_id lookup)
            if (nextSearch.trim()) {
                params.record_id = nextSearch.trim();
            }

            const { data } = await fetchAuditLogs(params as Record<string, string | number>);
            setLogs(data.data);
            setTotalCount(data.count);
            setPage(nextPage);
        } finally {
            setIsLoading(false);
        }
    }, []);

    const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

    // Client-side search fallback on the currently fetched page
    const visibleLogs = useMemo(() => {
        const query = search.trim().toLowerCase();
        if (!query) return logs;
        return logs.filter(
            (log) =>
                log.record_id.toLowerCase().includes(query) ||
                log.table_name.toLowerCase().includes(query) ||
                (log.changed_by && log.changed_by.toLowerCase().includes(query))
        );
    }, [logs, search]);

    const columns = useMemo<Column<AuditLogEntry>[]>(() => [
        {
            key: "created_at",
            label: "Date & time",
            render: (_value, log) => (
                <span className="whitespace-nowrap text-sm tabular-nums text-slate-600">
                    {formatTime(log.created_at)}
                </span>
            ),
        },
        {
            key: "changed_by",
            label: "Staff",
            render: (_value, log) => (
                <div className="flex items-center gap-3">
                    <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${avatarColor(shortId(log.changed_by))}`}>
                        {shortId(log.changed_by).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                        <p className="whitespace-nowrap text-xs font-medium text-slate-900">
                            {shortId(log.changed_by)}
                        </p>
                        <p className="whitespace-nowrap text-xs text-slate-500">
                            {log.batch_id ? log.batch_id.slice(0, 8) : "—"}
                        </p>
                    </div>
                </div>
            ),
        },
        {
            key: "action_type",
            label: "Action",
            render: (_value, log) => <ActionBadge action_type={log.action_type} />,
        },
        {
            key: "table_name",
            label: "Module",
            render: (_value, log) => (
                <span className="whitespace-nowrap text-slate-700 capitalize">
                    {log.table_name.toLowerCase().replace(/_/g, " ")}
                </span>
            ),
        },
        {
            key: "record_id",
            label: "Target",
            render: (_value, log) => (
                <span className="whitespace-nowrap text-slate-700 tabular-nums text-xs">
                    {log.record_id}
                </span>
            ),
        },
        {
            key: "new_data",
            label: "Changes",
            render: (_value, log) => {
                const oldKeys = log.old_data ? Object.keys(log.old_data) : [];
                const newKeys = log.new_data ? Object.keys(log.new_data) : [];
                const changedKeys = new Set([...oldKeys, ...newKeys]);

                return (
                    <div className="min-w-[14rem] max-w-xs">
                        {log.action_type === "INSERT" ? (
                            <p className="text-sm text-slate-800">New record created</p>
                        ) : log.action_type === "DELETE" ? (
                            <p className="text-sm text-slate-800">Record deleted</p>
                        ) : (
                            <p className="text-sm text-slate-800">
                                {Array.from(changedKeys).slice(0, 3).join(", ")}
                                {changedKeys.size > 3 ? ` +${changedKeys.size - 3} more` : ""}
                            </p>
                        )}
                        {log.action_type === "UPDATE" && (
                            <p className="text-xs text-slate-500 mt-0.5">Field values changed</p>
                        )}
                    </div>
                );
            },
        },
    ], []);

    return (
        <DefaultTablePreset<AuditLogEntry>
            title="Activity Logs"
            subtitle="Every create, update, and delete action recorded in the system."
            data={visibleLogs}
            isLoading={isLoading}
            columns={columns}
            totalPages={totalPages}
            page={page}
            onRun={loadLogs}
        />
    );
}

export default ActivityLogsPage;
