"use client";

import { useRouter, useParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useSocketEvent } from "@/components/socket-provider";
import { SocketEvents } from "@/lib/constants";
import { formatPrice, shortCode } from "@/lib/utils";
import type { OrderCreatedEvent, OrderUpdatedEvent } from "@/lib/types";

function playChime() {
  const audio = new Audio("/sound/notice.wav");
  audio.play().catch(() => undefined);
}

/** Keeps admin data fresh and alerts on new orders. Renders nothing. */
export function AdminRealtime() {
  const qc = useQueryClient();
  const router = useRouter();
  const { lang } = useParams<{ lang: string }>();

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["orders"] });
    qc.invalidateQueries({ queryKey: ["dashboard"] });
    qc.invalidateQueries({ queryKey: ["notifications"] });
  };

  useSocketEvent<OrderCreatedEvent>(SocketEvents.ORDER_CREATED, (order) => {
    playChime();
    refresh();
    toast.info(`New order ${shortCode(order.orderCode)}`, {
      description: `${order.tableName ?? "A table"} · ${formatPrice(order.totalPrice)}`,
      duration: 10_000,
      action: { label: "View", onClick: () => router.push(`/${lang}/orders`) },
    });
  });

  useSocketEvent<OrderUpdatedEvent>(SocketEvents.ORDER_UPDATED, refresh);

  return null;
}
