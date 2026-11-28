"use client";

import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useSocketEvent } from "@/components/socket-provider";
import { SocketEvents } from "@/lib/constants";
import { shortCode } from "@/lib/utils";
import type { OrderUpdatedEvent } from "@/lib/types";

/** Tells the guest when the kitchen confirms or rejects their order. */
export function CustomerRealtime() {
  const qc = useQueryClient();

  useSocketEvent<OrderUpdatedEvent>(SocketEvents.ORDER_UPDATED, (order) => {
    qc.invalidateQueries({ queryKey: ["my-orders"] });
    qc.invalidateQueries({ queryKey: ["table-notifications"] });
    new Audio("/sound/notice.wav").play().catch(() => undefined);

    if (order.status === "confirmed") {
      toast.success(`Order ${shortCode(order.orderCode)} confirmed`, {
        description: "The kitchen is preparing your food.",
        duration: 8000,
      });
    } else if (order.status === "rejected") {
      toast.error(`Order ${shortCode(order.orderCode)} was not accepted`, {
        description: "Please ask a waiter for help.",
        duration: 10_000,
      });
    }
  });

  return null;
}
