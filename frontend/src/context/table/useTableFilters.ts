import { useCallback, useState } from "react";
import type { Filters, RunTableQuery } from "/@/context/table/types";

export function useTableFilters<T>(
    resetPage: () => void,
    runQuery: RunTableQuery<T>,
) {
    const [search, setSearchState] = useState("");
    const [filters, setFilters] = useState<Filters<T>>({});

    /*
     * Changing the search resets pagination to page 1. TableFilters
     * debounces the run itself.
     */
    const setSearch = useCallback((value: string) => {
        setSearchState(value);
        resetPage();
    }, [resetPage]);

    /*
     * Changing a filter resets pagination to page 1 and immediately
     * fires the query with the next values (state updates are async).
     */
    const setFilter = useCallback((key: keyof T, value: string | null) => {
        const nextFilters = {...filters, [key]: value};

        setFilters(nextFilters);
        resetPage();
        runQuery({filters: nextFilters, page: 1});
    }, [filters, resetPage, runQuery]);

    /* Clear search + filters and return to page 1. */
    const clearFilters = useCallback(() => {
        setFilters({});
        setSearchState("");
        resetPage();
        runQuery({search: "", filters: {}, page: 1});
    }, [resetPage, runQuery]);

    return {search, filters, setSearch, setFilter, clearFilters};
}
