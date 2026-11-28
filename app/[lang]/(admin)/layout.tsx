import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { AppSidebar } from "@/components/admin/app-sidebar";
import { NotificationBell } from "@/components/admin/notification-bell";
import { AdminRealtime } from "@/components/admin/admin-realtime";
import { LiveIndicator } from "@/components/live-indicator";
import { SocketProvider } from "@/components/socket-provider";

export default async function AdminLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  const session = await auth();
  if (session?.user?.role !== "admin") {
    redirect(`/${lang}/signin`);
  }

  const sidebarOpen = (await cookies()).get("sidebar_state")?.value !== "false";

  return (
    <SocketProvider>
      <AdminRealtime />
      <SidebarProvider defaultOpen={sidebarOpen}>
        <AppSidebar lang={lang} userName={session.user.name || "Admin"} />
        <SidebarInset>
          <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-background/80 px-4 backdrop-blur">
            <SidebarTrigger className="-ml-1" />
            <Separator orientation="vertical" className="mr-1 data-[orientation=vertical]:h-4" />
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
  );
}
