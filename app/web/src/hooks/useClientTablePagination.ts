import { ChangeEvent, useEffect, useMemo, useState } from 'react';

export interface UseClientTablePaginationOptions {
  initialRowsPerPage?: number;
  resetDeps?: ReadonlyArray<unknown>;
}

export interface UseClientTablePaginationResult<T> {
  page: number;
  rowsPerPage: number;
  paginatedItems: T[];
  totalCount: number;
  setPage: (newPage: number) => void;
  handleChangePage: (_event: unknown, newPage: number) => void;
  handleChangeRowsPerPage: (
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => void;
}

export function useClientTablePagination<T>(
  items: ReadonlyArray<T>,
  options: UseClientTablePaginationOptions = {},
): UseClientTablePaginationResult<T> {
  const { initialRowsPerPage = 10, resetDeps = [] } = options;
  const [page, setPage] = useState<number>(0);
  const [rowsPerPage, setRowsPerPage] = useState<number>(initialRowsPerPage);

  useEffect(() => {
    setPage(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, resetDeps);

  const maxPage = Math.max(0, Math.ceil(items.length / rowsPerPage) - 1);
  const safePage = page > maxPage ? maxPage : page;

  useEffect(() => {
    if (page !== safePage) {
      setPage(safePage);
    }
  }, [page, safePage]);

  const paginatedItems = useMemo(() => {
    const start = safePage * rowsPerPage;
    return items.slice(start, start + rowsPerPage);
  }, [items, safePage, rowsPerPage]);

  const handleChangePage = (_event: unknown, newPage: number) => {
    setPage(newPage);
  };

  const handleChangeRowsPerPage = (
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const nextRowsPerPage = Number(event.target.value) || initialRowsPerPage;
    setRowsPerPage(nextRowsPerPage);
    setPage(0);
  };

  return {
    page: safePage,
    rowsPerPage,
    paginatedItems,
    totalCount: items.length,
    setPage,
    handleChangePage,
    handleChangeRowsPerPage,
  };
}
