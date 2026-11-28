import "server-only";
import prisma from "@/lib/db";
import { conflict } from "@/lib/api/http";
import { removeImage, saveImage } from "@/lib/api/upload";
import type { OrganizationInput } from "@/lib/zodSchema";

const DEFAULT_ID = "org_default";

/** The single organization row; created on first use if missing. */
export async function getOrganization() {
  const existing = await prisma.organization.findFirst({ orderBy: { createdAt: "asc" } });
  if (existing) return existing;
  return prisma.organization.create({
    data: {
      id: DEFAULT_ID,
      name: "My Hotel",
      clientPassCode: Math.floor(100000 + Math.random() * 900000).toString(),
    },
  });
}

/** Fields that are safe to show to guests (no QR passcode). */
export async function getPublicOrganization() {
  const publicFields: Partial<Awaited<ReturnType<typeof getOrganization>>> = { ...(await getOrganization()) };
  delete publicFields.clientPassCode;
  delete publicFields.createdAt;
  delete publicFields.updatedAt;
  return publicFields as Omit<Awaited<ReturnType<typeof getOrganization>>, "clientPassCode" | "createdAt" | "updatedAt">;
}

export async function updateOrganization(
  input: OrganizationInput,
  files: { logo?: File; coverPhoto?: File },
  remove: { logo?: boolean; coverPhoto?: boolean } = {}
) {
  const org = await getOrganization();

  if (input.clientPassCode !== org.clientPassCode) {
    const taken = await prisma.organization.findFirst({
      where: { clientPassCode: input.clientPassCode, id: { not: org.id } },
    });
    if (taken) throw conflict("This QR passcode is already in use");
  }

  const logo = files.logo ? await saveImage(files.logo) : undefined;
  const coverPhoto = files.coverPhoto ? await saveImage(files.coverPhoto) : undefined;

  // Optional text fields are cleared when left empty.
  const blankToNull = Object.fromEntries(
    Object.entries(input).map(([k, v]) => [k, v === undefined ? null : v])
  ) as Record<keyof OrganizationInput, string | null>;

  const updated = await prisma.organization.update({
    where: { id: org.id },
    data: {
      ...blankToNull,
      name: input.name,
      clientPassCode: input.clientPassCode,
      ...(logo ? { logo } : remove.logo ? { logo: null } : {}),
      ...(coverPhoto ? { coverPhoto } : remove.coverPhoto ? { coverPhoto: null } : {}),
    },
  });

  if (logo || remove.logo) await removeImage(org.logo);
  if (coverPhoto || remove.coverPhoto) await removeImage(org.coverPhoto);
  return updated;
}
