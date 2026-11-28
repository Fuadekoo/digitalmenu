"use client";

import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useSocketEvent } from "@/components/socket-provider";
import { SocketEvents } from "@/lib/constants";
import { shortCode } from "@/lib/utils";
import type { OrderDetail, OrderUpdatedEvent } from "@/lib/types";

/** Tells the guest when their order is confirmed/rejected and when a payment is verified. */
export function CustomerRealtime() {
  const qc = useQueryClient();

  useSocketEvent<OrderUpdatedEvent>(SocketEvents.ORDER_UPDATED, (event) => {
    // Compare with what the guest last saw, so each change is announced once.
    const before = qc.getQueryData<OrderDetail[]>(["my-orders"])?.find((o) => o.id === event.id);
    qc.invalidateQueries({ queryKey: ["my-orders"] });
    qc.invalidateQueries({ queryKey: ["table-notifications"] });

    const code = shortCode(event.orderCode);
    const statusChanged = !before || before.status !== event.status;
    const paymentChanged = before && before.paymentStatus !== event.paymentStatus;
    const chime = () => new Audio("/sound/notice.wav").play().catch(() => undefined);

    if (statusChanged && event.status === "confirmed") {
      chime();
      toast.success(`Order ${code} confirmed`, { description: "The kitchen is preparing your food.", duration: 8000 });
    } else if (statusChanged && event.status === "rejected") {
      chime();
      toast.error(`Order ${code} was not accepted`, { description: "Please ask a waiter for help.", duration: 10_000 });
    } else if (paymentChanged && event.paymentStatus === "paid") {
      chime();
      toast.success(`Payment for ${code} confirmed`, { description: "Thank you!", duration: 8000 });
    } else if (paymentChanged && before.paymentStatus === "pending" && event.paymentStatus === "unpaid") {
      chime();
      toast.error(`Receipt for ${code} couldn't be verified`, {
        description: "Try again or ask a waiter.",
        duration: 10_000,
      });
    }
  });

  return null;
}
