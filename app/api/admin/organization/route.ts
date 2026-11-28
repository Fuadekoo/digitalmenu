import { ok, parseForm, route } from "@/lib/api/http";
import { requirePermission } from "@/lib/api/guards";
import { organizationSchema } from "@/lib/zodSchema";
import { getOrganization, updateOrganization } from "@/lib/services/organization";

/** GET — full hotel profile, including the QR passcode. */
export const GET = route(async () => {
  await requirePermission("organization.manage");
  return ok(await getOrganization());
});

/**
 * PATCH multipart: profile fields + optional `logo` / `coverPhoto` images.
 * Send removeLogo=true / removeCoverPhoto=true to clear an image.
 */
export const PATCH = route(async (req) => {
  await requirePermission("organization.manage");
  const form = await req.clone().formData().catch(() => null);
  const { data, files } = await parseForm(req, organizationSchema);
  return ok(
    await updateOrganization(data, files, {
      logo: form?.get("removeLogo") === "true",
      coverPhoto: form?.get("removeCoverPhoto") === "true",
    })
  );
});
