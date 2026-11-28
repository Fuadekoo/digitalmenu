import type { ReactNode } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { ShieldOff } from "lucide-react";
import { currentStaff } from "@/lib/auth";
import { PAGE_PERMISSIONS, homePageFor } from "@/lib/permissions";
import { getPublicOrganization } from "@/lib/services/organization";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { AppSidebar } from "@/components/admin/app-sidebar";
import { NotificationBell } from "@/components/admin/notification-bell";
import { AdminRealtime } from "@/components/admin/admin-realtime";
import { StaffProvider } from "@/components/admin/staff-context";
import { SignOutButton } from "@/components/admin/sign-out-button";
import { LiveIndicator } from "@/components/live-indicator";
import { SocketProvider } from "@/components/socket-provider";

export default async function StaffLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  const staff = await currentStaff();
  if (!staff) redirect(`/${lang}/signin`);

  const home = homePageFor(staff.permissions);
  if (!home) {
    // Signed in, but the role grants no pages: explain instead of redirect-looping.
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-4 text-center">
        <div className="rounded-2xl bg-muted p-4">
          <ShieldOff className="size-8 text-muted-foreground" />
        </div>
        <h1 className="text-2xl font-semibold">No access yet</h1>
        <p className="max-w-sm text-muted-foreground">
          Your role ({staff.role.label}) doesn&apos;t include any pages. Ask an administrator to update your permissions.
        </p>
        <SignOutButton lang={lang} />
      </div>
    );
  }

  // Page-level permission check (the middleware passes the path along).
  const pathname = (await headers()).get("x-pathname") ?? "";
  const page = PAGE_PERMISSIONS.find((p) => new RegExp(`^/[a-z]{2}/${p.path}(/|$)`).test(pathname));
  if (page && !staff.permissions.includes(page.permission)) {
    redirect(`/${lang}/${home}`);
  }

  const [org, sidebarState] = await Promise.all([getPublicOrganization(), cookies()]);
  const sidebarOpen = sidebarState.get("sidebar_state")?.value !== "false";

  return (
    <StaffProvider me={staff}>
      <SocketProvider>
        <AdminRealtime />
        <SidebarProvider defaultOpen={sidebarOpen}>
          <AppSidebar lang={lang} orgName={org.name} orgLogo={org.logo} />
          <SidebarInset>
            <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-background/80 px-4 backdrop-blur">
              <SidebarTrigger className="-ml-1" />
              <Separator orientation="vertical" className="mr-1 data-[orientation=vertical]:h-4" />
              <span className="truncate text-sm text-muted-foreground">
                {staff.name} · {staff.role.label}
              </span>
              <div className="ml-auto flex items-center gap-2">
                <LiveIndicator />
                <NotificationBell />
              </div>
            </header>
            <main className="flex-1 p-4 md:p-6 lg:p-8">
              <div className="mx-auto w-full max-w-7xl">{children}</div>
            </main>
          </SidebarInset>
        </SidebarProvider>
      </SocketProvider>
    </StaffProvider>
  );
}
