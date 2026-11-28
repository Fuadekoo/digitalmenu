import "server-only";
import prisma from "@/lib/db";
import { ORDER_STATUS } from "@/lib/constants";

const DAY = 24 * 60 * 60 * 1000;

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export async function getDashboard() {
  const today = startOfDay(new Date());
  const weekStart = new Date(today.getTime() - 6 * DAY);

  const [weekOrders, pendingCount, productCount, tableCount, topItems, recentOrders] =
    await Promise.all([
      prisma.order.findMany({
        where: { createdAt: { gte: weekStart } },
        select: { createdAt: true, totalPrice: true, status: true },
      }),
      prisma.order.count({ where: { status: ORDER_STATUS.PENDING } }),
      prisma.product.count(),
      prisma.table.count(),
      prisma.orderItem.groupBy({
        by: ["productId"],
        where: { order: { status: ORDER_STATUS.CONFIRMED } },
        _sum: { quantity: true },
        orderBy: { _sum: { quantity: "desc" } },
        take: 5,
      }),
      prisma.order.findMany({
        orderBy: { createdAt: "desc" },
        take: 6,
        select: {
          id: true,
          orderCode: true,
          status: true,
          totalPrice: true,
          createdAt: true,
          table: { select: { name: true } },
        },
      }),
    ]);

  // Build a zero-filled 7 day series.
  const series = new Map<string, { date: string; orders: number; revenue: number }>();
  for (let i = 0; i < 7; i++) {
    const d = new Date(weekStart.getTime() + i * DAY);
    series.set(dayKey(d), { date: dayKey(d), orders: 0, revenue: 0 });
  }
  let todayOrders = 0;
  let todayRevenue = 0;
  for (const o of weekOrders) {
    const bucket = series.get(dayKey(o.createdAt));
    if (!bucket) continue;
    bucket.orders += 1;
    const isRevenue = o.status.toLowerCase() === ORDER_STATUS.CONFIRMED;
    if (isRevenue) bucket.revenue += o.totalPrice;
    if (o.createdAt >= today) {
      todayOrders += 1;
      if (isRevenue) todayRevenue += o.totalPrice;
    }
  }

  const productNames = await prisma.product.findMany({
    where: { id: { in: topItems.map((t) => t.productId) } },
    select: { id: true, name: true },
  });

  return {
    stats: {
      todayOrders,
      todayRevenue: Math.round(todayRevenue * 100) / 100,
      pendingOrders: pendingCount,
      products: productCount,
      tables: tableCount,
    },
    weekly: [...series.values()].map((d) => ({
      ...d,
      revenue: Math.round(d.revenue * 100) / 100,
    })),
    topProducts: topItems.map((t) => ({
      productId: t.productId,
      name: productNames.find((p) => p.id === t.productId)?.name ?? "Deleted product",
      quantity: t._sum.quantity ?? 0,
    })),
    recentOrders,
  };
}
