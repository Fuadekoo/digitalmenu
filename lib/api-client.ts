/**
 * Tiny typed fetch wrapper for the app's REST API.
 * Every endpoint responds with { data } on success or { error: { message } } on failure.
 */
export class ApiClientError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly details?: Record<string, string[] | undefined>
  ) {
    super(message);
  }
}

type Query = Record<string, string | number | boolean | null | undefined>;

function withQuery(url: string, query?: Query) {
  if (!query) return url;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
  }
  const qs = params.toString();
  return qs ? `${url}?${qs}` : url;
}

async function request<T>(
  method: string,
  url: string,
  body?: unknown,
  init?: { query?: Query; headers?: HeadersInit }
): Promise<T> {
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;
  const res = await fetch(withQuery(url, init?.query), {
    method,
    credentials: "same-origin",
    headers: {
      Accept: "application/json",
      ...(body !== undefined && !isForm && { "Content-Type": "application/json" }),
      ...init?.headers,
    },
    body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
  });

  let payload: { data?: T; error?: { message?: string; details?: Record<string, string[]> } } | null = null;
  try {
    payload = await res.json();
  } catch {
    // non-JSON response
  }

  if (!res.ok) {
    throw new ApiClientError(
      payload?.error?.message ??
        (res.status === 401 ? "Your session has expired. Please sign in again." : `Request failed (${res.status})`),
      res.status,
      payload?.error?.details
    );
  }
  return payload?.data as T;
}

export const api = {
  get: <T>(url: string, query?: Query, headers?: HeadersInit) =>
    request<T>("GET", url, undefined, { query, headers }),
  post: <T>(url: string, body?: unknown, headers?: HeadersInit) =>
    request<T>("POST", url, body ?? {}, { headers }),
  patch: <T>(url: string, body?: unknown, headers?: HeadersInit) =>
    request<T>("PATCH", url, body ?? {}, { headers }),
  delete: <T>(url: string, headers?: HeadersInit) =>
    request<T>("DELETE", url, undefined, { headers }),
};

export function errorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  return "Something went wrong";
}

/** Build a FormData from a plain object (skips undefined/null). */
export function toFormData(values: Record<string, unknown>, files?: Record<string, File | null | undefined>) {
  const fd = new FormData();
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined || value === null) continue;
    fd.append(key, String(value));
  }
  for (const [key, file] of Object.entries(files ?? {})) {
    if (file) fd.append(key, file);
  }
  return fd;
}
