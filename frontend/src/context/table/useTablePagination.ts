import { useCallback, useState } from "react";
import type { RunTableQuery } from "/@/context/table/types";

export function useTablePagination<T>(runQuery: RunTableQuery<T>) {
    const [page, setPageState] = useState(1);
    const [pageSize, setPageSizeState] = useState(10);

    const resetPage = useCallback(() => setPageState(1), []);

    const goToPage = useCallback((newPage: number) => {
        if (newPage < 1) {
            return;
        }

        setPageState(newPage);
        runQuery({page: newPage});
    }, [runQuery]);

    const nextPage = useCallback(() => {
        const newPage = page + 1;

        setPageState(newPage);
        runQuery({page: newPage});
    }, [page, runQuery]);

    const previousPage = useCallback(() => {
        if (page <= 1) {
            return;
        }

        const newPage = page - 1;

        setPageState(newPage);
        runQuery({page: newPage});
    }, [page, runQuery]);

    /* Changing page size resets to page 1. */
    const setPageSize = useCallback((newPageSize: number) => {
        if (newPageSize < 1) {
            return;
        }

        setPageSizeState(newPageSize);
        setPageState(1);
        runQuery({page: 1, pageSize: newPageSize});
    }, [runQuery]);

    return {
        page,
        pageSize,
        resetPage,
        goToPage,
        setPageSize,
        nextPage,
        previousPage,
    };
}
