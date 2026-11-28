"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { api, errorMessage } from "@/lib/api-client";
import type { Paginated } from "@/lib/types";

export interface ListParams {
  page: number;
  pageSize: number;
  search?: string;
  [key: string]: string | number | undefined;
}

/** Paginated admin list backed by GET {url}?page&pageSize&search */
export function usePaginatedList<T>(key: string, url: string, params: ListParams) {
  return useQuery({
    queryKey: [key, params],
    queryFn: () => api.get<Paginated<T>>(url, params),
    placeholderData: keepPreviousData,
  });
}

/** Lightweight id/name lists used by select inputs. */
export function useOptions<T>(key: string, url: string) {
  return useQuery({
    queryKey: [key, "options"],
    queryFn: () => api.get<T[]>(url, { options: true }),
    staleTime: 60_000,
  });
}

/**
 * Mutation with consistent toasts and cache invalidation.
 * `invalidate` lists query-key prefixes to refetch on success.
 */
export function useApiMutation<TVars, TData = unknown>(
  fn: (vars: TVars) => Promise<TData>,
  opts: {
    success?: string | ((data: TData, vars: TVars) => string);
    invalidate?: string[];
    onSuccess?: (data: TData, vars: TVars) => void;
  } = {}
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (data, vars) => {
      opts.invalidate?.forEach((key) => qc.invalidateQueries({ queryKey: [key] }));
      const msg = typeof opts.success === "function" ? opts.success(data, vars) : opts.success;
      if (msg) toast.success(msg);
      opts.onSuccess?.(data, vars);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}
