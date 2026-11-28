import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@/prisma/generated/client";
import { hashPassword, isPasswordHash } from "./password";

/**
 * Prisma 7 connects through a driver adapter. The MariaDB adapter also
 * supports MySQL. DATABASE_URL keeps the familiar
 * mysql://user:password@host:port/database format.
 */
function createAdapter() {
  const raw = process.env.DATABASE_URL;
  if (!raw) throw new Error("DATABASE_URL is not set");
  const url = new URL(raw);
  return new PrismaMariaDb({
    host: url.hostname,
    port: url.port ? Number(url.port) : 3306,
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: url.pathname.replace(/^\//, ""),
    connectionLimit: Number(url.searchParams.get("connection_limit")) || 10,
    // Needed for MySQL 8's default caching_sha2_password auth without TLS.
    allowPublicKeyRetrieval: true,
  });
}

type UserData = { password?: unknown } & Record<string, unknown>;

/** Hash `password` in user write data if it's plain text (supports `{ set: "…" }`). */
async function hashUserData<T>(data: T): Promise<T> {
  if (!data || typeof data !== "object") return data;
  const d = data as UserData;
  const raw = d.password;
  const plain =
    typeof raw === "string"
      ? raw
      : raw && typeof raw === "object" && typeof (raw as { set?: unknown }).set === "string"
        ? (raw as { set: string }).set
        : undefined;
  if (plain === undefined || isPasswordHash(plain)) return data;
  return { ...d, password: await hashPassword(plain) } as T;
}

function createClient() {
  // Safety net: no code path can store a plain-text password in `user`.
  return new PrismaClient({ adapter: createAdapter() }).$extends({
    name: "hash-user-passwords",
    query: {
      user: {
        async create({ args, query }) {
          args.data = await hashUserData(args.data);
          return query(args);
        },
        async update({ args, query }) {
          args.data = await hashUserData(args.data);
          return query(args);
        },
        async upsert({ args, query }) {
          args.create = await hashUserData(args.create);
          args.update = await hashUserData(args.update);
          return query(args);
        },
        async updateMany({ args, query }) {
          args.data = await hashUserData(args.data);
          return query(args);
        },
        async createMany({ args, query }) {
          args.data = Array.isArray(args.data)
            ? await Promise.all(args.data.map((d) => hashUserData(d)))
            : await hashUserData(args.data);
          return query(args);
        },
      },
    },
  });
}

type DbClient = ReturnType<typeof createClient>;
const globalForPrisma = globalThis as unknown as { prisma?: DbClient };

const prisma = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

export default prisma;
