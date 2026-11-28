"use client";

import { useRouter, useParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useSocketEvent } from "@/components/socket-provider";
import { SocketEvents } from "@/lib/constants";
import { formatPrice, shortCode } from "@/lib/utils";
import type { OrderCreatedEvent, OrderUpdatedEvent } from "@/lib/types";
import { useStaff } from "./staff-context";

function playChime() {
  const audio = new Audio("/sound/notice.wav");
  audio.play().catch(() => undefined);
}

/** Keeps staff data fresh and alerts the right people about new orders. Renders nothing. */
export function AdminRealtime() {
  const qc = useQueryClient();
  const router = useRouter();
  const { lang } = useParams<{ lang: string }>();
  const { me } = useStaff();

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["orders"] });
    qc.invalidateQueries({ queryKey: ["order"] });
    qc.invalidateQueries({ queryKey: ["dashboard"] });
    qc.invalidateQueries({ queryKey: ["notifications"] });
  };

  useSocketEvent<OrderCreatedEvent>(SocketEvents.ORDER_CREATED, (order) => {
    refresh();
    // Only the table's waiter and staff who oversee all orders get an alert,
    // and never the person who just took the order themselves.
    if (order.exceptUserId === me.id || !order.recipientIds?.includes(me.id)) return;
    playChime();
    toast.info(`New order ${shortCode(order.orderCode)}`, {
      description: `${order.tableName ?? "A table"} · ${formatPrice(order.totalPrice)}`,
      duration: 10_000,
      action: { label: "View", onClick: () => router.push(`/${lang}/orders`) },
    });
  });

  useSocketEvent<OrderUpdatedEvent>(SocketEvents.ORDER_UPDATED, refresh);

  return null;
}
