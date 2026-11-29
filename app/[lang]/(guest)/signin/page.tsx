import { Suspense } from "react";
import prisma from "@/lib/db";
import { DEMO_ACCOUNTS, isDemoMode } from "@/lib/demo";
import { SignInForm, type DemoButton } from "@/components/sign-in-form";

export const metadata = { title: "Staff sign in" };
export const dynamic = "force-dynamic";

/** Demo accounts that actually exist (seeded) and are active. */
async function availableDemoAccounts(): Promise<DemoButton[]> {
  if (!isDemoMode()) return [];
  const users = await prisma.user.findMany({
    where: { phone: { in: DEMO_ACCOUNTS.map((a) => a.phone) }, isActive: true },
    select: { phone: true, username: true, role: { select: { name: true, label: true } } },
  });
  return DEMO_ACCOUNTS.flatMap((a) => {
    const u = users.find((x) => x.phone === a.phone && x.role.name === a.roleName);
    return u ? [{ key: a.key, label: u.role.label, name: u.username, description: a.description }] : [];
  });
}

export default async function SignInPage() {
  const demoAccounts = await availableDemoAccounts();
  return (
    <div className="flex min-h-[calc(100dvh-3.5rem)] items-center justify-center bg-muted/30 px-4 py-10">
      <Suspense>
        <SignInForm demoAccounts={demoAccounts} />
      </Suspense>
    </div>
  );
}
