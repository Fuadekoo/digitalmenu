/**
 * JWT helpers (HS256 via `jose`). Edge-safe: no database or Node-only APIs,
 * so this module is shared by middleware, route handlers and server.ts.
 */
import { SignJWT, jwtVerify, errors } from "jose";

export const AUTH_COOKIE = "access_token";
const ISSUER = "digital-menu";
const AUDIENCE = "digital-menu:admin";

/** Token lifetime in seconds (JWT_EXPIRES_IN, default 7 days). */
export const TOKEN_TTL_SECONDS = Number(process.env.JWT_EXPIRES_IN) || 60 * 60 * 24 * 7;

export interface AuthUser {
  id: string;
  role: string;
  name: string;
}

function secretKey() {
  const secret = process.env.JWT_SECRET || process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("JWT_SECRET (or AUTH_SECRET) must be set and at least 32 characters long");
  }
  return new TextEncoder().encode(secret);
}

export async function signToken(user: AuthUser) {
  const expiresAt = new Date(Date.now() + TOKEN_TTL_SECONDS * 1000);
  const token = await new SignJWT({ role: user.role, name: user.name })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(user.id)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(expiresAt)
    .sign(secretKey());
  return { token, expiresAt };
}

/** Returns the user for a valid token, or null if it is missing, expired or tampered with. */
export async function verifyToken(token: string | null | undefined): Promise<AuthUser | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), {
      issuer: ISSUER,
      audience: AUDIENCE,
      algorithms: ["HS256"],
    });
    if (!payload.sub || typeof payload.role !== "string") return null;
    return {
      id: payload.sub,
      role: payload.role,
      name: typeof payload.name === "string" ? payload.name : "",
    };
  } catch (error) {
    if (!(error instanceof errors.JOSEError)) console.error("[jwt] verify failed:", error);
    return null;
  }
}

/** Extract a token from `Authorization: Bearer …` or the auth cookie header. */
export function tokenFromHeaders(authorization?: string | null, cookieHeader?: string | null) {
  const bearer = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (bearer) return bearer.trim();
  const match = cookieHeader?.match(new RegExp(`(?:^|;\\s*)${AUTH_COOKIE}=([^;]+)`));
  return match ? decodeURIComponent(match[1]) : null;
}

export function authCookieOptions(secure: boolean) {
  return {
    httpOnly: true,
    secure,
    sameSite: "lax" as const,
    path: "/",
    maxAge: TOKEN_TTL_SECONDS,
  };
}
