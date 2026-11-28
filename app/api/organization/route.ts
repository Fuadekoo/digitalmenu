import { ok, route } from "@/lib/api/http";
import { getPublicOrganization } from "@/lib/services/organization";
import { listActiveBankAccounts } from "@/lib/services/bank-accounts";

export const dynamic = "force-dynamic";

/** GET /api/organization — public hotel profile (no QR passcode) + active payment accounts. */
export const GET = route(async () => {
  const [org, bankAccounts] = await Promise.all([getPublicOrganization(), listActiveBankAccounts()]);
  return ok({ ...org, bankAccounts });
});
