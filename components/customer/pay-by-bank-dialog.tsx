"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Copy, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ImageUpload } from "@/components/image-upload";
import { AccountLogo } from "@/components/account-logo";
import { useApiMutation } from "@/hooks/use-api";
import { api, toFormData } from "@/lib/api-client";
import { cn, formatPrice, shortCode } from "@/lib/utils";
import type { BankAccount, Organization } from "@/lib/types";

type PayableOrder = { id: string; orderCode: string; totalPrice: number };

export function PayByBankDialog({ order, onOpenChange }: { order: PayableOrder | null; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={!!order} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[94dvh] overflow-y-auto sm:max-w-md">
        {order && <PayForm key={order.id} order={order} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function PayForm({ order, onDone }: { order: PayableOrder; onDone: () => void }) {
  const org = useQuery({ queryKey: ["organization", "public"], queryFn: () => api.get<Organization>("/api/organization") });
  const accounts = org.data?.bankAccounts ?? [];
  const [selected, setSelected] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<File | null>(null);
  const [reference, setReference] = useState("");
  const [errors, setErrors] = useState<{ account?: string; receipt?: string }>({});

  // With a single account there's nothing to choose.
  const accountId = selected ?? (accounts.length === 1 ? accounts[0].id : null);

  const submit = useApiMutation(
    () =>
      api.post(
        `/api/orders/${order.id}/receipt`,
        toFormData({ reference: reference || undefined, bankAccountId: accountId ?? undefined }, { receipt })
      ),
    { success: "Receipt sent — we'll confirm your payment shortly", invalidate: ["my-orders"], onSuccess: onDone }
  );

  const onSend = () => {
    const next = {
      account: accounts.length > 0 && !accountId ? "Choose the account you sent the money to" : undefined,
      receipt: receipt ? undefined : "Take a photo of your receipt or upload it",
    };
    setErrors(next);
    if (!next.account && !next.receipt) submit.mutate(undefined);
  };

  return (
    <div className="flex flex-col gap-6">
      <DialogHeader>
        <DialogTitle>Pay by transfer</DialogTitle>
        <DialogDescription>
          Order {shortCode(order.orderCode)} · send exactly <span className="font-semibold text-foreground">{formatPrice(order.totalPrice)}</span>
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-2">
        <p className="text-sm font-semibold">1. Send the money to {accounts.length > 1 ? "one of these accounts" : "this account"}</p>
        {org.isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        ) : accounts.length === 0 ? (
          <p className="rounded-xl border bg-muted/40 p-4 text-sm text-muted-foreground">
            Ask your waiter for the account details, then upload your receipt below.
          </p>
        ) : (
          <div className="space-y-2" role="radiogroup" aria-label="Payment account">
            {accounts.map((a) => (
              <AccountOption
                key={a.id}
                account={a}
                selected={accountId === a.id}
                selectable={accounts.length > 1}
                onSelect={() => {
                  setSelected(a.id);
                  setErrors((e) => ({ ...e, account: undefined }));
                }}
              />
            ))}
          </div>
        )}
        {errors.account && <p className="text-sm text-destructive">{errors.account}</p>}
      </div>

      <FieldGroup className="gap-4">
        <Field data-invalid={!!errors.receipt}>
          <FieldLabel>2. Photo of your receipt</FieldLabel>
          <ImageUpload
            camera
            value={receipt}
            onChange={(f) => {
              setReceipt(f);
              setErrors((e) => ({ ...e, receipt: undefined }));
            }}
            invalid={!!errors.receipt}
            disabled={submit.isPending}
          />
          {errors.receipt && <FieldError>{errors.receipt}</FieldError>}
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
        <Button onClick={onSend} disabled={submit.isPending}>
          {submit.isPending && <Loader2 className="animate-spin" />}
          Send receipt
        </Button>
      </DialogFooter>
    </div>
  );
}

function AccountOption({
  account: a,
  selected,
  selectable,
  onSelect,
}: {
  account: BankAccount;
  selected: boolean;
  selectable: boolean;
  onSelect: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const copy = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(a.accountNumber).then(() => {
      setCopied(true);
      toast.success(`${a.bankName} number copied`);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div
      role={selectable ? "radio" : undefined}
      aria-checked={selectable ? selected : undefined}
      tabIndex={selectable ? 0 : undefined}
      onClick={selectable ? onSelect : undefined}
      onKeyDown={(e) => selectable && (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onSelect())}
      className={cn(
        "rounded-xl border p-3 transition-colors",
        selectable && "cursor-pointer hover:bg-muted/50",
        selected && selectable && "border-primary bg-accent/60 ring-1 ring-primary"
      )}
    >
      <div className="flex items-center gap-3">
        {selectable && (
          <span
            className={cn(
              "flex size-4 shrink-0 items-center justify-center rounded-full border",
              selected ? "border-primary bg-primary" : "border-muted-foreground/40"
            )}
          >
            {selected && <span className="size-1.5 rounded-full bg-primary-foreground" />}
          </span>
        )}
        <AccountLogo account={a} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{a.bankName}</p>
          <p className="truncate text-xs text-muted-foreground">{a.accountName}</p>
          <p className="font-mono text-sm font-semibold tracking-wide">{a.accountNumber}</p>
        </div>
        <Button type="button" variant="outline" size="icon-sm" onClick={copy} aria-label={`Copy ${a.bankName} account number`}>
          {copied ? <Check /> : <Copy />}
        </Button>
      </div>
      {a.instructions && <p className="mt-2 rounded-md bg-muted/60 px-2.5 py-1.5 text-xs text-muted-foreground">{a.instructions}</p>}
    </div>
  );
}
