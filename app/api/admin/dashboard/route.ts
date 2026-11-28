import { ok, route } from "@/lib/api/http";
import { requireAdmin } from "@/lib/api/guards";
import { getDashboard } from "@/lib/services/dashboard";

export const GET = route(async () => {
  await requireAdmin();
  return ok(await getDashboard());
});
