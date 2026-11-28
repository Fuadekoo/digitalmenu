import { ok, route } from "@/lib/api/http";
import { requireAdmin } from "@/lib/api/guards";

/** GET /api/auth/me -> the signed-in admin (401 when the token is missing/invalid). */
export const GET = route(async () => ok(await requireAdmin()));
