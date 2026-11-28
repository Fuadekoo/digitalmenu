import { ok, parseJson, route } from "@/lib/api/http";
import { requirePermission } from "@/lib/api/guards";
import { reorderSchema } from "@/lib/zodSchema";
import { reorderBankAccounts } from "@/lib/services/bank-accounts";

/** POST { ids: string[] } — the accounts in their new display order. */
export const POST = route(async (req) => {
  await requirePermission("organization.manage");
  const { ids } = await parseJson(req, reorderSchema);
  await reorderBankAccounts(ids);
  return ok({ ids });
});
