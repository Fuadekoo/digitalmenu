import { created, ok, parseForm, route } from "@/lib/api/http";
import { requirePermission } from "@/lib/api/guards";
import { bankAccountSchema } from "@/lib/zodSchema";
import { createBankAccount, listActiveBankAccounts, listBankAccounts } from "@/lib/services/bank-accounts";

/**
 * GET /api/admin/bank-accounts            — all accounts (organization.manage)
 * GET /api/admin/bank-accounts?active=true — active accounts for recording payments
 */
export const GET = route(async (req) => {
  if (req.nextUrl.searchParams.get("active") === "true") {
    await requirePermission("payments.record", "organization.manage");
    return ok(await listActiveBankAccounts());
  }
  await requirePermission("organization.manage");
  return ok(await listBankAccounts());
});

/** POST multipart: type, bankName, accountName, accountNumber, instructions?, isActive, logo? */
export const POST = route(async (req) => {
  await requirePermission("organization.manage");
  const { data, files } = await parseForm(req, bankAccountSchema);
  return created(await createBankAccount(data, files.logo));
});
