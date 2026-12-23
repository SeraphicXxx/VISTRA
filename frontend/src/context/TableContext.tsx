import {
    createContext,
    useContext,
    useMemo,
    type ReactNode,
} from "react";

import { useTableFilters } from "/@/context/table/useTableFilters";
import { useTablePagination } from "/@/context/table/useTablePagination";
import { useTableQueryRunner } from "/@/context/table/useTableQueryRunner";
import type {
    TableContextValue,
    TableRunHandler,
} from "/@/context/table/types";

export type {Filters} from "/@/context/table/types";

/*
 * React contexts cannot take a type parameter, so the stored value is
 * type-erased with `unknown`. TableProvider and useTableContext put
 * the row type back on each side of the context.
 */
const TableContext =
    createContext<TableContextValue<unknown> | undefined>(
        undefined,
    );

interface TableProviderProps<T> {
    children: ReactNode;
    onRun?: TableRunHandler<T>;
}

export function TableProvider<T>({
                                     children,
                                     onRun,
                                 }: TableProviderProps<T>) {
    const {runQuery, syncQuery} = useTableQueryRunner<T>(onRun);

    const {
        page,
        pageSize,
        resetPage,
        goToPage,
        setPageSize,
        nextPage,
        previousPage,
    } = useTablePagination<T>(runQuery);

    const {
        search,
        filters,
        setSearch,
        setFilter,
        clearFilters,
    } = useTableFilters<T>(resetPage, runQuery);

    syncQuery({search, filters, page, pageSize});

    const contextValue = useMemo<TableContextValue<T>>(
        () => ({
            search,
            setSearch,

            filters,
            setFilter,
            clearFilters,

            page,
            pageSize,

            setPage: goToPage,
            setPageSize,

            nextPage,
            previousPage,
            goToPage,

            run: runQuery,
        }),
        [
            search,
            setSearch,

            filters,
            setFilter,
            clearFilters,

            page,
            pageSize,

            goToPage,
            setPageSize,
            nextPage,
            previousPage,

            runQuery,
        ],
    );

    return (
        <TableContext.Provider value={contextValue}>
            {children}
        </TableContext.Provider>
    );
}

export function useTableContext<T>(): TableContextValue<T> {
    const context = useContext(TableContext);

    if (!context) {
        throw new Error(
            "useTableContext must be used within a TableProvider",
        );
    }

    // The provider stored this value with the caller's row type.
    return context as TableContextValue<T>;
}
