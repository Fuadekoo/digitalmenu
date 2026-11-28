"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { ArrowDown, ArrowUp, Landmark, Loader2, Pencil, Plus, Smartphone, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { AccountLogo } from "@/components/account-logo";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { ImageUpload } from "@/components/image-upload";
import { useApiMutation } from "@/hooks/use-api";
import { api, errorMessage, toFormData } from "@/lib/api-client";
import { cn, fileUrl } from "@/lib/utils";
import { bankAccountSchema, type BankAccountInput } from "@/lib/zodSchema";
import type { BankAccount } from "@/lib/types";

const KEY = ["bank-accounts"];

/** Manage the bank / mobile-money accounts guests can pay into. */
export function BankAccountsCard() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: KEY,
    queryFn: () => api.get<BankAccount[]>("/api/admin/bank-accounts"),
  });
  const [editing, setEditing] = useState<BankAccount | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<BankAccount | null>(null);

  const toggle = useApiMutation(
    (a: BankAccount) =>
      api.patch(
        `/api/admin/bank-accounts/${a.id}`,
        toFormData({ type: a.type, bankName: a.bankName, accountName: a.accountName, accountNumber: a.accountNumber, instructions: a.instructions ?? "", isActive: !a.isActive })
      ),
    { success: (_d, a) => (a.isActive ? `${a.bankName} hidden from guests` : `${a.bankName} shown to guests`), invalidate: KEY }
  );
  const remove = useApiMutation((id: string) => api.delete(`/api/admin/bank-accounts/${id}`), {
    success: "Account removed",
    invalidate: KEY,
    onSuccess: () => setDeleting(null),
  });

  const move = async (index: number, delta: number) => {
    if (!data) return;
    const ids = data.map((a) => a.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(index + delta, 0, moved);
    // Optimistic reorder so the list doesn't jump.
    qc.setQueryData<BankAccount[]>(KEY, ids.map((id) => data.find((a) => a.id === id)!));
    try {
      await api.post("/api/admin/bank-accounts/reorder", { ids });
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      qc.invalidateQueries({ queryKey: KEY });
    }
  };

  const openForm = (a: BankAccount | null) => {
    setEditing(a);
    setFormOpen(true);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Landmark className="size-4" /> Payment accounts
        </CardTitle>
        <CardDescription>
          Bank and mobile-money accounts guests can transfer to. They choose one and upload their receipt.
        </CardDescription>
        <CardAction>
          <Button type="button" size="sm" onClick={() => openForm(null)}>
            <Plus /> Add account
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : !data?.length ? (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed px-4 py-8 text-center">
            <Landmark className="size-6 text-muted-foreground" />
            <p className="font-medium">No payment accounts yet</p>
            <p className="max-w-sm text-sm text-muted-foreground">
              Add your bank accounts (e.g. CBE, Awash, Dashen) or mobile money (e.g. Telebirr) so guests can pay by transfer.
            </p>
            <Button type="button" variant="outline" size="sm" className="mt-1" onClick={() => openForm(null)}>
              <Plus /> Add your first account
            </Button>
          </div>
        ) : (
          <ul className="divide-y rounded-xl border">
            {data.map((a, i) => (
              <li key={a.id} className={cn("flex items-center gap-3 p-3", !a.isActive && "bg-muted/40")}>
                <div className="flex flex-col">
                  <Button type="button" variant="ghost" size="icon-xs" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up">
                    <ArrowUp />
                  </Button>
                  <Button type="button" variant="ghost" size="icon-xs" disabled={i === data.length - 1} onClick={() => move(i, 1)} aria-label="Move down">
                    <ArrowDown />
                  </Button>
                </div>
                <AccountLogo account={a} />
                <div className={cn("min-w-0 flex-1", !a.isActive && "opacity-60")}>
                  <p className="flex flex-wrap items-center gap-1.5 font-medium">
                    {a.bankName}
                    {a.type === "mobile_money" && <Badge variant="outline">Mobile money</Badge>}
                    {!a.isActive && <Badge variant="secondary">Hidden</Badge>}
                  </p>
                  <p className="truncate font-mono text-sm">{a.accountNumber}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {a.accountName}
                    {a._count?.payments ? ` · ${a._count.payments} payment${a._count.payments === 1 ? "" : "s"}` : ""}
                  </p>
                </div>
                <Switch
                  checked={!!a.isActive}
                  onCheckedChange={() => toggle.mutate(a)}
                  disabled={toggle.isPending}
                  aria-label={a.isActive ? `Hide ${a.bankName} from guests` : `Show ${a.bankName} to guests`}
                />
                <Button type="button" variant="ghost" size="icon-sm" onClick={() => openForm(a)} aria-label={`Edit ${a.bankName}`}>
                  <Pencil />
                </Button>
                <Button type="button" variant="ghost" size="icon-sm" onClick={() => setDeleting(a)} aria-label={`Remove ${a.bankName}`}>
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
          {formOpen && <AccountForm key={editing?.id ?? "new"} account={editing} onDone={() => setFormOpen(false)} />}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Remove ${deleting?.bankName}?`}
        description={
          deleting?._count?.payments
            ? `Payments were already made to this account, so it can't be removed. Switch it off instead to hide it from guests.`
            : "Guests will no longer see this account."
        }
        confirmLabel="Remove"
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />
    </Card>
  );
}

type FormValues = z.input<typeof bankAccountSchema>;

function AccountForm({ account, onDone }: { account: BankAccount | null; onDone: () => void }) {
  const [logo, setLogo] = useState<File | null>(null);
  const form = useForm<FormValues, unknown, BankAccountInput>({
    resolver: zodResolver(bankAccountSchema),
    defaultValues: {
      type: account?.type ?? "bank",
      bankName: account?.bankName ?? "",
      accountName: account?.accountName ?? "",
      accountNumber: account?.accountNumber ?? "",
      instructions: account?.instructions ?? "",
      isActive: account?.isActive ?? true,
    },
  });
  const save = useApiMutation(
    (values: BankAccountInput) => {
      const body = toFormData(values, { logo });
      return account ? api.patch(`/api/admin/bank-accounts/${account.id}`, body) : api.post("/api/admin/bank-accounts", body);
    },
    { success: account ? "Account updated" : "Account added", invalidate: KEY, onSuccess: onDone }
  );
  const { errors } = form.formState;
  const type = form.watch("type");

  return (
    <form onSubmit={form.handleSubmit((v) => save.mutate(v))} className="flex flex-col gap-6">
      <DialogHeader>
        <DialogTitle>{account ? `Edit ${account.bankName}` : "New payment account"}</DialogTitle>
        <DialogDescription>Guests see these details when they pay by transfer.</DialogDescription>
      </DialogHeader>

      <FieldGroup className="gap-4">
        <Controller
          control={form.control}
          name="type"
          render={({ field }) => (
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Account type">
              {[
                { value: "bank" as const, label: "Bank", icon: Landmark },
                { value: "mobile_money" as const, label: "Mobile money", icon: Smartphone },
              ].map((t) => (
                <button
                  key={t.value}
                  type="button"
                  role="radio"
                  aria-checked={field.value === t.value}
                  onClick={() => field.onChange(t.value)}
                  className={cn(
                    "flex items-center justify-center gap-2 rounded-lg border p-3 text-sm font-medium",
                    field.value === t.value ? "border-primary bg-accent text-accent-foreground ring-1 ring-primary" : "hover:bg-muted"
                  )}
                >
                  <t.icon className="size-4" /> {t.label}
                </button>
              ))}
            </div>
          )}
        />
        <Field data-invalid={!!errors.bankName}>
          <FieldLabel htmlFor="bankName">{type === "mobile_money" ? "Service" : "Bank"}</FieldLabel>
          <Input
            id="bankName"
            autoFocus
            placeholder={type === "mobile_money" ? "e.g. Telebirr" : "e.g. Commercial Bank of Ethiopia"}
            aria-invalid={!!errors.bankName}
            {...form.register("bankName")}
          />
          <FieldError errors={[errors.bankName]} />
        </Field>
        <Field data-invalid={!!errors.accountName}>
          <FieldLabel htmlFor="accountName">Account holder</FieldLabel>
          <Input id="accountName" placeholder="Name on the account" aria-invalid={!!errors.accountName} {...form.register("accountName")} />
          <FieldError errors={[errors.accountName]} />
        </Field>
        <Field data-invalid={!!errors.accountNumber}>
          <FieldLabel htmlFor="accountNumber">{type === "mobile_money" ? "Phone / wallet number" : "Account number"}</FieldLabel>
          <Input id="accountNumber" inputMode="numeric" className="font-mono" aria-invalid={!!errors.accountNumber} {...form.register("accountNumber")} />
          <FieldError errors={[errors.accountNumber]} />
        </Field>
        <Field>
          <FieldLabel htmlFor="instructions">Instructions (optional)</FieldLabel>
          <Textarea id="instructions" rows={2} placeholder="e.g. Write your table number as the reason" {...form.register("instructions")} />
        </Field>
        <Field>
          <FieldLabel>Logo (optional)</FieldLabel>
          <ImageUpload value={logo} onChange={setLogo} currentUrl={account?.logo ? fileUrl(account.logo) : null} disabled={save.isPending} />
        </Field>
        <Controller
          control={form.control}
          name="isActive"
          render={({ field }) => (
            <FieldLabel htmlFor="isActive">
              <Field orientation="horizontal">
                <FieldContent>
                  <span className="font-medium">Show to guests</span>
                  <FieldDescription>Turn off to hide it without deleting it</FieldDescription>
                </FieldContent>
                <Switch id="isActive" checked={!!field.value} onCheckedChange={field.onChange} />
              </Field>
            </FieldLabel>
          )}
        />
      </FieldGroup>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone} disabled={save.isPending}>
          Cancel
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending && <Loader2 className="animate-spin" />}
          {account ? "Save changes" : "Add account"}
        </Button>
      </DialogFooter>
    </form>
  );
}
