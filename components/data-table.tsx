"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Inbox, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useDebounce } from "@/hooks/use-debounce";
import { cn } from "@/lib/utils";
import type { Pagination } from "@/lib/types";

export interface Column<T> {
  key: string;
  header: ReactNode;
  cell: (row: T, index: number) => ReactNode;
  className?: string;
  /**
   * Phone layout (rows render as cards below the `md` breakpoint):
   *  - "hide":   leave this column out of the card
   *  - "footer": render full-width at the bottom of the card (good for action buttons)
   * By default a column named "actions" sits in the card's top-right corner and
   * every other column becomes a label/value pair.
   */
  mobile?: "hide" | "footer";
}

interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[] | undefined;
  rowKey: (row: T) => string;
  pagination?: Pagination;
  isLoading?: boolean;
  isFetching?: boolean;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  onSearchChange: (search: string) => void;
  searchPlaceholder?: string;
  toolbar?: ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
  /** Column shown as the card title on phones (defaults to the first column). */
  mobilePrimaryKey?: string;
}

const PAGE_SIZES = [10, 25, 50, 100];

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  pagination,
  isLoading,
  isFetching,
  onPageChange,
  onPageSizeChange,
  onSearchChange,
  searchPlaceholder = "Search…",
  toolbar,
  emptyTitle = "Nothing here yet",
  emptyDescription = "Records you add will show up here.",
  mobilePrimaryKey,
}: DataTableProps<T>) {
  const [search, setSearch] = useState("");
  const debounced = useDebounce(search);

  useEffect(() => {
    onSearchChange(debounced.trim());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const page = pagination?.page ?? 1;
  const pageSize = pagination?.pageSize ?? 10;
  const total = pagination?.total ?? 0;
  const totalPages = pagination?.totalPages ?? 1;
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={searchPlaceholder}
            className="h-9 pr-8 pl-8"
            aria-label="Search"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded-sm p-0.5 text-muted-foreground hover:text-foreground"
              aria-label="Clear search"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
        {toolbar && <div className="flex flex-wrap items-center gap-2">{toolbar}</div>}
      </div>

      {/* Phones: one card per row */}
      <div className={cn("flex flex-col gap-3 transition-opacity md:hidden", isFetching && !isLoading && "opacity-70")}>
        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 w-full rounded-xl" />)
        ) : rows && rows.length > 0 ? (
          rows.map((row, i) => {
            const index = (page - 1) * pageSize + i;
            const primary = columns.find((c) => c.key === (mobilePrimaryKey ?? columns[0]?.key));
            const corner = columns.find((c) => c.key === "actions" && c.mobile !== "footer");
            const footer = columns.filter((c) => c.mobile === "footer");
            const details = columns.filter(
              (c) => c !== primary && c !== corner && c.mobile !== "footer" && c.mobile !== "hide"
            );
            return (
              <div key={rowKey(row)} className="rounded-xl border bg-card p-4 shadow-xs">
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">{primary?.cell(row, index)}</div>
                  {corner && <div className="-mt-1 -mr-2 shrink-0">{corner.cell(row, index)}</div>}
                </div>
                {details.length > 0 && (
                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 border-t pt-3 text-sm">
                    {details.map((col) => (
                      <div key={col.key} className="min-w-0">
                        <dt className="mb-0.5 text-xs text-muted-foreground">{col.header}</dt>
                        <dd className="min-w-0 truncate">{col.cell(row, index)}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                {footer.map((col) => (
                  <div key={col.key} className="mt-3 border-t pt-3">
                    {col.cell(row, index)}
                  </div>
                ))}
              </div>
            );
          })
        ) : (
          <div className="flex flex-col items-center justify-center gap-2 rounded-xl border bg-card px-6 py-12 text-center">
            <div className="rounded-full bg-muted p-3">
              <Inbox className="size-5 text-muted-foreground" />
            </div>
            <p className="font-medium">{debounced ? "No matching results" : emptyTitle}</p>
            <p className="text-sm text-muted-foreground">
              {debounced ? `Nothing matches "${debounced}".` : emptyDescription}
            </p>
          </div>
        )}
      </div>

      {/* Tablets & up: classic table */}
      <div
        className={cn(
          "hidden overflow-hidden rounded-xl border bg-card transition-opacity md:block",
          isFetching && !isLoading && "opacity-70"
        )}
      >
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              {columns.map((col) => (
                <TableHead key={col.key} className={cn("h-10 text-xs font-medium tracking-wide text-muted-foreground uppercase", col.className)}>
                  {col.header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  {columns.map((col) => (
                    <TableCell key={col.key} className={col.className}>
                      <Skeleton className="h-5 w-full max-w-[160px]" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : rows && rows.length > 0 ? (
              rows.map((row, i) => (
                <TableRow key={rowKey(row)}>
                  {columns.map((col) => (
                    <TableCell key={col.key} className={cn("py-3", col.className)}>
                      {col.cell(row, (page - 1) * pageSize + i)}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={columns.length} className="h-56">
                  <div className="flex flex-col items-center justify-center gap-2 text-center">
                    <div className="rounded-full bg-muted p-3">
                      <Inbox className="size-5 text-muted-foreground" />
                    </div>
                    <p className="font-medium">{debounced ? "No matching results" : emptyTitle}</p>
                    <p className="max-w-sm text-sm text-muted-foreground">
                      {debounced ? `Nothing matches "${debounced}". Try a different search.` : emptyDescription}
                    </p>
                  </div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex flex-col-reverse items-center justify-between gap-3 text-sm text-muted-foreground sm:flex-row">
        <p>
          {total > 0 ? (
            <>
              Showing <span className="font-medium text-foreground">{from}</span>–
              <span className="font-medium text-foreground">{to}</span> of{" "}
              <span className="font-medium text-foreground">{total}</span>
            </>
          ) : (
            "No results"
          )}
        </p>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="hidden sm:inline">Rows per page</span>
            <Select value={String(pageSize)} onValueChange={(v) => onPageSizeChange(Number(v))}>
              <SelectTrigger size="sm" className="w-[72px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PAGE_SIZES.map((size) => (
                  <SelectItem key={size} value={String(size)}>
                    {size}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-1">
            <span className="mr-2 whitespace-nowrap">
              Page {page} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="icon-sm"
              onClick={() => onPageChange(page - 1)}
              disabled={page <= 1 || isLoading}
              aria-label="Previous page"
            >
              <ChevronLeft />
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              onClick={() => onPageChange(page + 1)}
              disabled={page >= totalPages || isLoading}
              aria-label="Next page"
            >
              <ChevronRight />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Pagination/search state for a DataTable; resets to page 1 on search/size change. */
export function useTableState(initialPageSize = 10) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const [search, setSearch] = useState("");
  return {
    params: { page, pageSize, search: search || undefined },
    onPageChange: setPage,
    onPageSizeChange: (size: number) => {
      setPageSize(size);
      setPage(1);
    },
    onSearchChange: (value: string) => {
      setSearch(value);
      setPage(1);
    },
  };
}
