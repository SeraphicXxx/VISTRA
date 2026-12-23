import { useCallback, useRef } from "react";
import type {
    RunTableQuery,
    TableQueryState,
    TableRunHandler,
} from "/@/context/table/types";

const INITIAL_QUERY = {
    search: "",
    filters: {},
    page: 1,
    pageSize: 10,
};

/*
 * Keeps the latest onRun callback and query state in refs, so the
 * returned runQuery keeps a stable identity for the debounced search
 * and never reads stale values.
 *
 * Overrides are merged into the stored state: React state updates are
 * asynchronous, so a setter cannot rely on the next render to have
 * happened before the query runs.
 */
export function useTableQueryRunner<T>(onRun?: TableRunHandler<T>) {
    const queryRef = useRef<TableQueryState<T>>(INITIAL_QUERY);
    const onRunRef = useRef(onRun);
    onRunRef.current = onRun;

    /* Store the latest state values after each provider render. */
    const syncQuery = useCallback((state: TableQueryState<T>) => {
        queryRef.current = state;
    }, []);

    const runQuery = useCallback<RunTableQuery<T>>((overrides) => {
        const next = {...queryRef.current, ...overrides};
        onRunRef.current?.(
            next.search,
            next.filters,
            next.page,
            next.pageSize,
        );
    }, []);

    return {runQuery, syncQuery};
}
