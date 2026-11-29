/**
 * Validates environment variables at startup so misconfiguration fails fast
 * with a readable message instead of breaking at the first request.
 * Called from server.ts. See .env.example for documentation.
 */
import { z } from "zod";

const optionalString = z
  .string()
  .optional()
  .transform((v) => (v && v.trim() !== "" ? v.trim() : undefined));

const schema = z
  .object({
    DATABASE_URL: z
      .string({ required_error: "is required" })
      .refine((v) => /^(mysql|mariadb):\/\/.+/.test(v), "must look like mysql://USER:PASSWORD@HOST:PORT/DATABASE"),
    JWT_SECRET: optionalString,
    AUTH_SECRET: optionalString,
    JWT_EXPIRES_IN: optionalString.refine(
      (v) => v === undefined || (/^\d+$/.test(v) && Number(v) > 0),
      "must be a positive number of seconds"
    ),
    DOMAIN_NAME: optionalString.refine(
      (v) => v === undefined || /^https?:\/\/[^/]+$/.test(v.replace(/\/+$/, "")),
      "must be a URL like https://your-domain.com (protocol, no path)"
    ),
    SERVER_HOST: optionalString,
    DEMO_MODE: optionalString.refine((v) => v === undefined || ["true", "false"].includes(v.toLowerCase()), "must be true or false"),
    PORT: optionalString.refine(
      (v) => v === undefined || (/^\d+$/.test(v) && Number(v) > 0 && Number(v) < 65536),
      "must be a valid port number"
    ),
    NEXT_PUBLIC_SOCKET_URL: optionalString.refine(
      (v) => v === undefined || /^(https?|wss?):\/\//.test(v),
      "must be empty or a URL like https://your-domain.com"
    ),
    NEXT_PUBLIC_VAPID_PUBLIC_KEY: optionalString,
    VAPID_PRIVATE_KEY: optionalString,
    VAPID_SUBJECT: optionalString.refine(
      (v) => v === undefined || /^(mailto:|https:\/\/)/.test(v),
      "must start with mailto: or https://"
    ),
  })
  .superRefine((env, ctx) => {
    const secret = env.JWT_SECRET ?? env.AUTH_SECRET;
    if (!secret) {
      ctx.addIssue({ code: "custom", path: ["JWT_SECRET"], message: "is required (generate one with: openssl rand -base64 48)" });
    } else if (secret.length < 32) {
      ctx.addIssue({ code: "custom", path: [env.JWT_SECRET ? "JWT_SECRET" : "AUTH_SECRET"], message: "must be at least 32 characters" });
    }
    if (Boolean(env.NEXT_PUBLIC_VAPID_PUBLIC_KEY) !== Boolean(env.VAPID_PRIVATE_KEY)) {
      ctx.addIssue({
        code: "custom",
        path: ["VAPID_PRIVATE_KEY"],
        message: "NEXT_PUBLIC_VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY must be set together",
      });
    }
  });

export type Env = z.infer<typeof schema>;

/** Returns the parsed env, or prints every problem and exits the process. */
export function validateEnv(): Env {
  const result = schema.safeParse(process.env);
  if (!result.success) {
    const lines = result.error.issues.map((i) => `  • ${i.path.join(".") || "env"} ${i.message}`);
    console.error(`\n❌ Invalid environment configuration:\n${lines.join("\n")}\n\nSee .env.example for details.\n`);
    process.exit(1);
  }

  const env = result.data;
  const warnings: string[] = [];
  if (!env.JWT_SECRET && env.AUTH_SECRET) warnings.push("AUTH_SECRET is deprecated — rename it to JWT_SECRET");
  if (!env.DOMAIN_NAME) warnings.push("DOMAIN_NAME is not set — QR codes will use the request's origin");
  if (!env.NEXT_PUBLIC_VAPID_PUBLIC_KEY) warnings.push("VAPID keys are not set — push notifications are disabled");
  if (process.env.NODE_ENV === "production" && env.DOMAIN_NAME?.startsWith("http://")) {
    warnings.push("DOMAIN_NAME uses http:// in production — use https://");
  }
  if (process.env.NODE_ENV === "production" && env.DEMO_MODE?.toLowerCase() === "true") {
    warnings.push("DEMO_MODE=true in production: anyone can sign in as the demo accounts from the sign-in page");
  }
  for (const w of warnings) console.warn(`⚠️  ${w}`);

  return env;
}
