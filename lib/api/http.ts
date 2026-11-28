import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { ZodError, type ZodTypeAny, type z } from "zod";
import { Prisma } from "@/prisma/generated/client";

/**
 * Consistent JSON envelope for every API route:
 *   success -> { data: T }
 *   failure -> { error: { message: string; details?: unknown } }
 */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details?: unknown
  ) {
    super(message);
  }
}

export const badRequest = (message: string, details?: unknown) =>
  new ApiError(400, message, details);
export const unauthorized = (message = "Authentication required") =>
  new ApiError(401, message);
export const forbidden = (message = "You do not have access to this resource") =>
  new ApiError(403, message);
export const notFound = (message = "Resource not found") =>
  new ApiError(404, message);
export const conflict = (message: string) => new ApiError(409, message);
export const tooManyRequests = (retryAfterSeconds: number) =>
  new ApiError(429, `Too many attempts. Try again in ${retryAfterSeconds} seconds.`, {
    retryAfter: retryAfterSeconds,
  });

export function ok<T>(data: T, status = 200) {
  return NextResponse.json({ data }, { status });
}

export function created<T>(data: T) {
  return ok(data, 201);
}

function toErrorResponse(error: unknown) {
  if (error instanceof ApiError) {
    return NextResponse.json(
      { error: { message: error.message, details: error.details } },
      { status: error.status }
    );
  }

  if (error instanceof ZodError) {
    const flat = error.flatten();
    const first =
      flat.formErrors[0] ??
      Object.values(flat.fieldErrors).flat()[0] ??
      "Invalid input";
    return NextResponse.json(
      { error: { message: first, details: flat.fieldErrors } },
      { status: 422 }
    );
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    switch (error.code) {
      case "P2002": {
        const target = (error.meta?.target as string[] | string | undefined) ?? "";
        const field = Array.isArray(target) ? target.join(", ") : target;
        return NextResponse.json(
          {
            error: {
              message: field
                ? `A record with this ${field} already exists`
                : "A record with these values already exists",
            },
          },
          { status: 409 }
        );
      }
      case "P2003":
        return NextResponse.json(
          {
            error: {
              message:
                "This record is still in use by other records and cannot be removed",
            },
          },
          { status: 409 }
        );
      case "P2025":
        return NextResponse.json(
          { error: { message: "Resource not found" } },
          { status: 404 }
        );
    }
  }

  console.error("[api] Unhandled error:", error);
  return NextResponse.json(
    { error: { message: "Something went wrong. Please try again." } },
    { status: 500 }
  );
}

type RouteContext<P> = { params: Promise<P> };

/** Wraps a route handler with uniform error handling. */
export function route<P = Record<string, string>>(
  handler: (req: NextRequest, ctx: RouteContext<P>) => Promise<Response>
) {
  return async (req: NextRequest, ctx: RouteContext<P>) => {
    try {
      return await handler(req, ctx);
    } catch (error) {
      return toErrorResponse(error);
    }
  };
}

/** Parse URL search params with a zod schema. */
export function parseQuery<S extends ZodTypeAny>(
  req: NextRequest,
  schema: S
): z.infer<S> {
  const raw: Record<string, string> = {};
  req.nextUrl.searchParams.forEach((value, key) => {
    if (value !== "") raw[key] = value;
  });
  return schema.parse(raw);
}

/** Parse a JSON body with a zod schema. */
export async function parseJson<S extends ZodTypeAny>(
  req: NextRequest,
  schema: S
): Promise<z.infer<S>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw badRequest("Request body must be valid JSON");
  }
  return schema.parse(body);
}

/**
 * Parse a multipart/form-data body. Text fields are validated with the schema;
 * files are returned separately so the caller decides how to store them.
 */
export async function parseForm<S extends ZodTypeAny>(
  req: NextRequest,
  schema: S
): Promise<{ data: z.infer<S>; files: Record<string, File> }> {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw badRequest("Request body must be multipart/form-data");
  }
  const fields: Record<string, string> = {};
  const files: Record<string, File> = {};
  form.forEach((value, key) => {
    if (typeof value === "string") fields[key] = value;
    else if (value.size > 0) files[key] = value;
  });
  return { data: schema.parse(fields), files };
}
