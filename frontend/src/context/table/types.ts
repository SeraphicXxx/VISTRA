export type Filters<T> = Partial<Record<keyof T, string | null>>;

export type TableRunHandler<T> = (
    search: string,
    filters: Filters<T>,
    page: number,
    pageSize: number,
) => void;

export interface TableQueryState<T> {
    search: string;
    filters: Filters<T>;
    page: number;
    pageSize: number;
}

export type RunTableQuery<T> = (
    overrides?: Partial<TableQueryState<T>>,
) => void;

export interface TableContextValue<T> extends TableQueryState<T> {
    setSearch: (value: string) => void;

    setFilter: (
        key: keyof T,
        value: string | null,
    ) => void;
    clearFilters: () => void;

    setPage: (page: number) => void;
    setPageSize: (pageSize: number) => void;

    nextPage: () => void;
    previousPage: () => void;
    goToPage: (page: number) => void;

    run: () => void;
}
