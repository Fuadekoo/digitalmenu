import { ok, route } from "@/lib/api/http";
import { getMenu } from "@/lib/services/catalog";

export const dynamic = "force-dynamic";

/** GET /api/menu -> { promotions, categories, products } (public) */
export const GET = route(async () => ok(await getMenu()));
