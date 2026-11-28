import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getTableInfo, hasCustomerAccess } from "@/lib/services/customer";
import { getPublicOrganization } from "@/lib/services/organization";
import { SocketProvider } from "@/components/socket-provider";
import { CustomerHeader, CustomerBottomNav } from "@/components/customer/customer-shell";
import { CustomerRealtime } from "@/components/customer/customer-realtime";

export default async function CustomerLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ lang: string; passcode: string; tid: string }>;
}) {
  const { lang, passcode, tid } = await params;
  if (!(await hasCustomerAccess(passcode, tid))) {
    redirect(`/${lang}/forbidden`);
  }
  const [table, org] = await Promise.all([getTableInfo(tid), getPublicOrganization()]);
  const base = `/${lang}/${passcode}/${tid}`;

  return (
    <SocketProvider tableId={tid}>
      <CustomerRealtime />
      <div className="flex min-h-dvh flex-col bg-muted/30">
        <CustomerHeader
          base={base}
          tableName={table?.name ?? "Your table"}
          tableNumber={table?.tNumber}
          orgName={org.name}
          orgLogo={org.logo}
        />
        <main className="mx-auto w-full max-w-5xl flex-1 pb-28 md:pb-10">{children}</main>
        <CustomerBottomNav base={base} />
      </div>
    </SocketProvider>
  );
}
