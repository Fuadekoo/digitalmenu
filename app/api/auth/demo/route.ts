import { z } from "zod";
import prisma from "@/lib/db";
import { notFound, parseJson, route } from "@/lib/api/http";
import { startSession } from "@/lib/api/session";
import { DEMO_ACCOUNTS, isDemoMode } from "@/lib/demo";

const schema = z.object({ account: z.enum(["admin", "manager", "cashier", "waiter"]) });

/**
 * POST /api/auth/demo { account } — one-click sign-in as a seeded demo account.
 * Only available in demo mode (development by default, or DEMO_MODE=true);
 * otherwise this endpoint doesn't exist (404).
 */
export const POST = route(async (req) => {
  if (!isDemoMode()) throw notFound();
  const { account } = await parseJson(req, schema);
  const demo = DEMO_ACCOUNTS.find((a) => a.key === account)!;

  const user = await prisma.user.findUnique({
    where: { phone: demo.phone },
    select: { id: true, username: true, isActive: true, role: { select: { name: true } } },
  });
  if (!user || !user.isActive || user.role.name !== demo.roleName) {
    throw notFound("This demo account isn't set up. Run `npm run db:seed` first.");
  }
  return startSession(req, { id: user.id, role: user.role.name, name: user.username });
});
