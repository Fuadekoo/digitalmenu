import { ok, parseForm, route } from "@/lib/api/http";
import { requirePermission } from "@/lib/api/guards";
import { bankAccountSchema } from "@/lib/zodSchema";
import { deleteBankAccount, updateBankAccount } from "@/lib/services/bank-accounts";

type Params = { id: string };

/** PATCH multipart: same fields as POST; send removeLogo=true to clear the logo. */
export const PATCH = route<Params>(async (req, { params }) => {
  await requirePermission("organization.manage");
  const { id } = await params;
  const removeLogo = (await req.clone().formData().catch(() => null))?.get("removeLogo") === "true";
  const { data, files } = await parseForm(req, bankAccountSchema);
  return ok(await updateBankAccount(id, data, files.logo, removeLogo));
});

/** DELETE — only accounts that never received a payment; otherwise turn them off. */
export const DELETE = route<Params>(async (_req, { params }) => {
  await requirePermission("organization.manage");
  const { id } = await params;
  await deleteBankAccount(id);
  return ok({ id });
});
