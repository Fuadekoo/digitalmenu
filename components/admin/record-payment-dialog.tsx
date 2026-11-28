"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Banknote, Landmark, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ImageUpload } from "@/components/image-upload";
import { AccountLogo } from "@/components/account-logo";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useApiMutation } from "@/hooks/use-api";
import { api, toFormData } from "@/lib/api-client";
import { cn, formatPrice, shortCode } from "@/lib/utils";
import type { BankAccount } from "@/lib/types";

const UNKNOWN = "__unknown__";

export interface PayableOrder {
  id: string;
  orderCode: string;
  totalPrice: number;
}

/** Record a cash or bank-transfer payment; bank transfers need a receipt photo (camera or upload). */
export function RecordPaymentDialog({ order, onOpenChange }: { order: PayableOrder | null; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={!!order} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[94dvh] overflow-y-auto sm:max-w-md">
        {order && <PaymentForm key={order.id} order={order} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function PaymentForm({ order, onDone }: { order: PayableOrder; onDone: () => void }) {
  const [method, setMethod] = useState<"cash" | "bank_transfer">("cash");
  const [receipt, setReceipt] = useState<File | null>(null);
  const [reference, setReference] = useState("");
  const [amount, setAmount] = useState("");
  const [receiptError, setReceiptError] = useState<string | null>(null);
  const [bankAccountId, setBankAccountId] = useState<string>(UNKNOWN);
  const accounts = useQuery({
    queryKey: ["bank-accounts", "active"],
    queryFn: () => api.get<BankAccount[]>("/api/admin/bank-accounts", { active: true }),
    enabled: method === "bank_transfer",
  });

  const save = useApiMutation(
    () =>
      api.post(
        `/api/admin/orders/${order.id}/payments`,
        toFormData(
          {
            method,
            reference: reference || undefined,
            amount: amount || undefined,
            bankAccountId: method === "bank_transfer" && bankAccountId !== UNKNOWN ? bankAccountId : undefined,
          },
          { receipt }
        )
      ),
    { success: "Payment recorded", invalidate: ["orders", "order", "dashboard"], onSuccess: onDone }
  );

  const submit = () => {
    if (method === "bank_transfer" && !receipt) {
      setReceiptError("Take a photo of the bank receipt or upload it");
      return;
    }
    save.mutate(undefined);
  };

  const methods = [
    { value: "cash" as const, label: "Cash", icon: Banknote },
    { value: "bank_transfer" as const, label: "Bank transfer", icon: Landmark },
  ];

  return (
    <div className="flex flex-col gap-6">
      <DialogHeader>
        <DialogTitle>Record payment</DialogTitle>
        <DialogDescription>
          Order {shortCode(order.orderCode)} · total {formatPrice(order.totalPrice)}
        </DialogDescription>
      </DialogHeader>

      <FieldGroup className="gap-4">
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Payment method">
          {methods.map((m) => (
            <button
              key={m.value}
              type="button"
              role="radio"
              aria-checked={method === m.value}
              onClick={() => {
                setMethod(m.value);
                setReceiptError(null);
              }}
              className={cn(
                "flex flex-col items-center gap-1.5 rounded-xl border p-4 text-sm font-medium transition-colors",
                method === m.value ? "border-primary bg-accent text-accent-foreground ring-1 ring-primary" : "hover:bg-muted"
              )}
            >
              <m.icon className="size-5" />
              {m.label}
            </button>
          ))}
        </div>

        <Field>
          <FieldLabel htmlFor="amount">Amount</FieldLabel>
          <Input
            id="amount"
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            placeholder="Remaining balance"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          <FieldDescription>Leave empty to record the full remaining balance.</FieldDescription>
        </Field>

        {method === "bank_transfer" && (
          <>
            <Field data-invalid={!!receiptError}>
              <FieldLabel>Receipt photo</FieldLabel>
              <ImageUpload
                camera
                value={receipt}
                onChange={(f) => {
                  setReceipt(f);
                  setReceiptError(null);
                }}
                invalid={!!receiptError}
                disabled={save.isPending}
              />
              {receiptError && <FieldError>{receiptError}</FieldError>}
            </Field>
            {(accounts.data?.length ?? 0) > 0 && (
              <Field>
                <FieldLabel>Paid into</FieldLabel>
                <Select value={bankAccountId} onValueChange={setBankAccountId}>
                  <SelectTrigger className="h-auto min-h-9 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={UNKNOWN}>Not sure</SelectItem>
                    {accounts.data?.map((a) => (
                      <SelectItem key={a.id} value={a.id}>
                        <span className="flex items-center gap-2">
                          <AccountLogo account={a} className="size-6 rounded-md" />
                          {a.bankName} <span className="font-mono text-muted-foreground">{a.accountNumber}</span>
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            )}
            <Field>
              <FieldLabel htmlFor="reference">Transaction reference</FieldLabel>
              <Input id="reference" placeholder="Optional" value={reference} onChange={(e) => setReference(e.target.value)} />
            </Field>
          </>
        )}
      </FieldGroup>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone} disabled={save.isPending}>
          Cancel
        </Button>
        <Button onClick={submit} disabled={save.isPending}>
          {save.isPending && <Loader2 className="animate-spin" />}
          Record payment
        </Button>
      </DialogFooter>
    </div>
  );
}
