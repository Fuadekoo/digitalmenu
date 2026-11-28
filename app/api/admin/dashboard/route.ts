import { ok, route } from "@/lib/api/http";
import { requirePermission } from "@/lib/api/guards";
import { getDashboard } from "@/lib/services/dashboard";

export const GET = route(async () => {
  await requirePermission("dashboard.view");
  return ok(await getDashboard());
});
