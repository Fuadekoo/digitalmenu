"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { formatDistanceToNow, format } from "date-fns";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ArrowRight, Banknote, Clock, Receipt, Armchair, UtensilsCrossed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/page-header";
import { OrderStatusBadge } from "@/components/status-badge";
import { api } from "@/lib/api-client";
import { formatPrice, shortCode } from "@/lib/utils";
import type { DashboardData } from "@/lib/types";

const chartConfig = {
  revenue: { label: "Revenue", color: "var(--chart-1)" },
} satisfies ChartConfig;

export default function DashboardPage() {
  const { lang } = useParams<{ lang: string }>();
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard"],
    queryFn: () => api.get<DashboardData>("/api/admin/dashboard"),
    refetchInterval: 60_000,
  });

  const stats = [
    { label: "Revenue today", value: data && formatPrice(data.stats.todayRevenue), hint: "Confirmed orders", icon: Banknote },
    { label: "Orders today", value: data?.stats.todayOrders, hint: "All statuses", icon: Receipt },
    { label: "Awaiting confirmation", value: data?.stats.pendingOrders, hint: "Pending right now", icon: Clock, highlight: (data?.stats.pendingOrders ?? 0) > 0 },
    { label: "Menu & tables", value: data && `${data.stats.products} / ${data.stats.tables}`, hint: "Products / tables", icon: UtensilsCrossed },
  ];

  const weekly = (data?.weekly ?? []).map((d) => ({ ...d, label: format(new Date(`${d.date}T00:00:00`), "EEE") }));
  const maxTop = Math.max(1, ...(data?.topProducts ?? []).map((p) => p.quantity));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Dashboard" description="A live overview of today's activity." />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label} className={s.highlight ? "border-primary/40 bg-accent/40" : undefined}>
            <CardHeader>
              <CardDescription className="text-xs sm:text-sm">{s.label}</CardDescription>
              <CardTitle className="text-xl font-semibold tabular-nums sm:text-2xl">
                {isLoading ? <Skeleton className="h-8 w-24" /> : s.value ?? "—"}
              </CardTitle>
              <CardAction>
                <div className="hidden rounded-lg bg-primary/10 p-2 text-primary sm:block">
                  <s.icon className="size-4" />
                </div>
              </CardAction>
            </CardHeader>
            <CardContent className="hidden text-xs text-muted-foreground sm:block">{s.hint}</CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Revenue — last 7 days</CardTitle>
            <CardDescription>Confirmed orders only</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-[200px] w-full sm:h-[260px]" />
            ) : (
              <ChartContainer config={chartConfig} className="h-[200px] w-full sm:h-[260px]">
                <BarChart data={weekly} margin={{ left: 4, right: 4 }}>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
                  <YAxis tickLine={false} axisLine={false} width={48} />
                  <ChartTooltip
                    cursor={false}
                    content={
                      <ChartTooltipContent
                        formatter={(value, _name, item) => (
                          <div className="flex w-full justify-between gap-4">
                            <span className="text-muted-foreground">{item.payload.orders} orders</span>
                            <span className="font-mono font-medium tabular-nums">{formatPrice(Number(value))}</span>
                          </div>
                        )}
                      />
                    }
                  />
                  <Bar dataKey="revenue" fill="var(--color-revenue)" radius={6} />
                </BarChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Best sellers</CardTitle>
            <CardDescription>By quantity, all time</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-8 w-full" />)
            ) : data?.topProducts.length ? (
              data.topProducts.map((p, i) => (
                <div key={p.productId} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="truncate">
                      <span className="mr-2 text-muted-foreground tabular-nums">{i + 1}.</span>
                      {p.name}
                    </span>
                    <span className="font-medium tabular-nums">{p.quantity}</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${(p.quantity / maxTop) * 100}%` }} />
                  </div>
                </div>
              ))
            ) : (
              <p className="py-8 text-center text-sm text-muted-foreground">No confirmed orders yet.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent orders</CardTitle>
          <CardAction>
            <Button variant="ghost" size="sm" asChild>
              <Link href={`/${lang}/orders`}>
                View all <ArrowRight />
              </Link>
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent className="px-0">
          {isLoading ? (
            <div className="space-y-2 px-6">
              {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
            </div>
          ) : data?.recentOrders.length ? (
            <ul className="divide-y">
              {data.recentOrders.map((o) => (
                <li key={o.id} className="flex items-center gap-3 px-4 py-3 text-sm sm:gap-4 sm:px-6">
                  <div className="hidden rounded-lg bg-muted p-2 sm:block">
                    <Armchair className="size-4 text-muted-foreground" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">
                      {shortCode(o.orderCode)} <span className="font-normal text-muted-foreground">· {o.table?.name ?? "No table"}</span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDistanceToNow(new Date(o.createdAt), { addSuffix: true })}
                    </p>
                  </div>
                  <OrderStatusBadge status={o.status} className="hidden min-[360px]:inline-flex" />
                  <span className="text-right font-medium tabular-nums sm:w-28">{formatPrice(o.totalPrice)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-8 text-center text-sm text-muted-foreground">No orders yet.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
