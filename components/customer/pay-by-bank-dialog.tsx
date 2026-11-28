"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Copy, Landmark, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ImageUpload } from "@/components/image-upload";
import { useApiMutation } from "@/hooks/use-api";
import { api, toFormData } from "@/lib/api-client";
import { formatPrice, shortCode } from "@/lib/utils";
import type { Organization } from "@/lib/types";

export function PayByBankDialog({
  order,
  onOpenChange,
}: {
  order: { id: string; orderCode: string; totalPrice: number } | null;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={!!order} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[94dvh] overflow-y-auto sm:max-w-md">
        {order && <PayForm key={order.id} order={order} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function PayForm({ order, onDone }: { order: { id: string; orderCode: string; totalPrice: number }; onDone: () => void }) {
  const org = useQuery({ queryKey: ["organization", "public"], queryFn: () => api.get<Organization>("/api/organization") });
  const [receipt, setReceipt] = useState<File | null>(null);
  const [reference, setReference] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const submit = useApiMutation(
    () => api.post(`/api/orders/${order.id}/receipt`, toFormData({ reference: reference || undefined }, { receipt })),
    {
      success: "Receipt sent — we'll confirm your payment shortly",
      invalidate: ["my-orders"],
      onSuccess: onDone,
    }
  );

  const bank = org.data;
  const hasBank = bank?.bankAccountNumber;

  return (
    <div className="flex flex-col gap-6">
      <DialogHeader>
        <DialogTitle>Pay by bank transfer</DialogTitle>
        <DialogDescription>
          Order {shortCode(order.orderCode)} · {formatPrice(order.totalPrice)}
        </DialogDescription>
      </DialogHeader>

      <div className="rounded-xl border bg-muted/40 p-4">
        <p className="mb-3 flex items-center gap-2 text-sm font-semibold">
          <Landmark className="size-4" /> 1. Transfer to
        </p>
        {org.isLoading ? (
          <Skeleton className="h-16 w-full" />
        ) : hasBank ? (
          <dl className="space-y-1.5 text-sm">
            {bank.bankName && (
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Bank</dt>
                <dd className="text-right font-medium">{bank.bankName}</dd>
              </div>
            )}
            {bank.bankAccountName && (
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Name</dt>
                <dd className="text-right font-medium">{bank.bankAccountName}</dd>
              </div>
            )}
            <div className="flex items-center justify-between gap-4">
              <dt className="text-muted-foreground">Account</dt>
              <dd className="flex items-center gap-1 font-mono font-medium">
                {bank.bankAccountNumber}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Copy account number"
                  onClick={() =>
                    navigator.clipboard.writeText(bank.bankAccountNumber!).then(() => {
                      setCopied(true);
                      toast.success("Account number copied");
                      setTimeout(() => setCopied(false), 2000);
                    })
                  }
                >
                  {copied ? <Check /> : <Copy />}
                </Button>
              </dd>
            </div>
            <div className="flex justify-between gap-4 border-t pt-1.5">
              <dt className="text-muted-foreground">Amount</dt>
              <dd className="font-semibold tabular-nums">{formatPrice(order.totalPrice)}</dd>
            </div>
          </dl>
        ) : (
          <p className="text-sm text-muted-foreground">Ask your waiter for the bank account details.</p>
        )}
      </div>

      <FieldGroup className="gap-4">
        <Field data-invalid={!!error}>
          <FieldLabel>2. Photo of your receipt</FieldLabel>
          <ImageUpload
            camera
            value={receipt}
            onChange={(f) => {
              setReceipt(f);
              setError(null);
            }}
            invalid={!!error}
            disabled={submit.isPending}
          />
          {error && <FieldError>{error}</FieldError>}
        </Field>
        <Field>
          <FieldLabel htmlFor="reference">Transaction reference (optional)</FieldLabel>
          <Input id="reference" value={reference} onChange={(e) => setReference(e.target.value)} placeholder="e.g. FT2433…" />
        </Field>
      </FieldGroup>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone} disabled={submit.isPending}>
          Cancel
        </Button>
        <Button
          onClick={() => (receipt ? submit.mutate(undefined) : setError("Take a photo of your receipt or upload it"))}
          disabled={submit.isPending}
        >
          {submit.isPending && <Loader2 className="animate-spin" />}
          Send receipt
        </Button>
      </DialogFooter>
    </div>
  );
}
