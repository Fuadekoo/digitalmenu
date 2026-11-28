"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Armchair,
  Building2,
  ChevronsUpDown,
  KeyRound,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Megaphone,
  Receipt,
  UtensilsCrossed,
  Users,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { fileUrl } from "@/lib/utils";
import type { Permission } from "@/lib/permissions";
import { useStaff } from "./staff-context";
import { signOut } from "./sign-out-button";

const NAV: { label: string; items: { title: string; url: string; icon: typeof Receipt; permission: Permission }[] }[] = [
  {
    label: "Overview",
    items: [
      { title: "Dashboard", url: "dashboard", icon: LayoutDashboard, permission: "dashboard.view" },
      { title: "Orders", url: "orders", icon: Receipt, permission: "orders.view" },
    ],
  },
  {
    label: "Menu",
    items: [
      { title: "Categories", url: "category", icon: LayoutGrid, permission: "menu.manage" },
      { title: "Products", url: "products", icon: UtensilsCrossed, permission: "menu.manage" },
      { title: "Promotions", url: "promotions", icon: Megaphone, permission: "menu.manage" },
    ],
  },
  {
    label: "Restaurant",
    items: [
      { title: "Tables", url: "tables", icon: Armchair, permission: "tables.manage" },
      { title: "Staff", url: "staff", icon: Users, permission: "staff.manage" },
    ],
  },
  {
    label: "Administration",
    items: [
      { title: "Roles & permissions", url: "roles", icon: KeyRound, permission: "roles.manage" },
      { title: "Hotel profile", url: "organization", icon: Building2, permission: "organization.manage" },
    ],
  },
];

export function AppSidebar({ lang, orgName, orgLogo }: { lang: string; orgName: string; orgLogo: string | null }) {
  const pathname = usePathname();
  const { isMobile, setOpenMobile } = useSidebar();
  const { me, can } = useStaff();
  const initials = me.name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const groups = NAV.map((g) => ({ ...g, items: g.items.filter((i) => can(i.permission)) })).filter(
    (g) => g.items.length > 0
  );

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link href={`/${lang}/${groups[0]?.items[0]?.url ?? "orders"}`}>
                <div className="relative flex aspect-square size-8 items-center justify-center overflow-hidden rounded-lg bg-primary/10">
                  <Image src={orgLogo ? fileUrl(orgLogo) : "/logo.png"} alt="" fill sizes="32px" className="object-cover" />
                </div>
                <div className="grid flex-1 text-left leading-tight">
                  <span className="truncate font-semibold">{orgName}</span>
                  <span className="truncate text-xs text-muted-foreground">Staff console</span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {groups.map((group) => (
          <SidebarGroup key={group.label}>
            <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => {
                  const href = `/${lang}/${item.url}`;
                  const active = pathname === href || pathname.startsWith(`${href}/`);
                  return (
                    <SidebarMenuItem key={item.url}>
                      <SidebarMenuButton asChild isActive={active} tooltip={item.title}>
                        <Link href={href} onClick={() => isMobile && setOpenMobile(false)}>
                          <item.icon />
                          <span>{item.title}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton size="lg" className="data-[state=open]:bg-sidebar-accent">
                  <Avatar className="size-8 rounded-lg">
                    <AvatarFallback className="rounded-lg bg-primary text-primary-foreground">
                      {initials || "ST"}
                    </AvatarFallback>
                  </Avatar>
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-medium">{me.name}</span>
                    <span className="truncate text-xs text-muted-foreground">{me.role.label}</span>
                  </div>
                  <ChevronsUpDown className="ml-auto size-4" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent side={isMobile ? "bottom" : "right"} align="end" className="w-56">
                <DropdownMenuLabel className="font-normal">
                  <p className="text-sm font-medium">{me.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {me.role.label} · {me.phone}
                  </p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onSelect={() => signOut(lang)}>
                  <LogOut />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
