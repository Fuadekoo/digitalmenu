import { ok, route } from "@/lib/api/http";
import { getPublicOrganization } from "@/lib/services/organization";

export const dynamic = "force-dynamic";

/** GET /api/organization — public hotel profile (no QR passcode). */
export const GET = route(async () => ok(await getPublicOrganization()));
