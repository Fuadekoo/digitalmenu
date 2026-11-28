"use client";

import { useState } from "react";
import { format } from "date-fns";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Pencil, Phone, Plus, Trash2 } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { DataTable, useTableState, type Column } from "@/components/data-table";
import { PageHeader } from "@/components/page-header";
import { RowActions } from "@/components/row-actions";
import { useApiMutation, usePaginatedList } from "@/hooks/use-api";
import { api } from "@/lib/api-client";
import { waiterSchema, type WaiterInput } from "@/lib/zodSchema";
import type { Waiter } from "@/lib/types";

const KEY = "waiters";

export default function WaitersPage() {
  const table = useTableState();
  const { data, isLoading, isFetching } = usePaginatedList<Waiter>(KEY, "/api/admin/waiters", table.params);

  const [editing, setEditing] = useState<Waiter | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Waiter | null>(null);

  const remove = useApiMutation((id: string) => api.delete(`/api/admin/waiters/${id}`), {
    success: "Waiter removed",
    invalidate: [KEY, "tables"],
    onSuccess: () => setDeleting(null),
  });

  const openForm = (w: Waiter | null) => {
    setEditing(w);
    setFormOpen(true);
  };

  const columns: Column<Waiter>[] = [
    {
      key: "name",
      header: "Waiter",
      cell: (w) => (
        <div className="flex items-center gap-3">
          <Avatar className="size-9">
            <AvatarFallback className="bg-primary/10 text-primary">
              {w.name.split(" ").map((p) => p[0]).join("").slice(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <span className="font-medium">{w.name}</span>
        </div>
      ),
    },
    {
      key: "phone",
      header: "Phone",
      cell: (w) => (
        <a href={`tel:${w.phone}`} className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground">
          <Phone className="size-3.5" />
          {w.phone}
        </a>
      ),
    },
    {
      key: "tables",
      header: "Tables",
      cell: (w) => <Badge variant="secondary">{w._count?.table ?? 0}</Badge>,
    },
    {
      key: "joined",
      header: "Added",
      className: "hidden md:table-cell",
      cell: (w) => <span className="text-muted-foreground">{format(new Date(w.createdAt), "MMM d, yyyy")}</span>,
    },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      className: "w-12 text-right",
      cell: (w) => (
        <RowActions
          actions={[
            { label: "Edit", icon: <Pencil />, onSelect: () => openForm(w) },
            { label: "Remove", icon: <Trash2 />, destructive: true, separatorBefore: true, onSelect: () => setDeleting(w) },
          ]}
        />
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Waiters"
        description="Your floor staff. Assign them to tables from the Tables page."
        actions={
          <Button onClick={() => openForm(null)}>
            <Plus /> Add waiter
          </Button>
        }
      />

      <DataTable
        columns={columns}
        rows={data?.items}
        rowKey={(w) => w.id}
        pagination={data?.pagination}
        isLoading={isLoading}
        isFetching={isFetching}
        searchPlaceholder="Search by name or phone…"
        emptyTitle="No waiters yet"
        emptyDescription="Add your staff so you can assign them to tables."
        {...table}
      />

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="sm:max-w-md">
          {formOpen && <WaiterForm key={editing?.id ?? "new"} waiter={editing} onDone={() => setFormOpen(false)} />}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Remove waiter?"
        description={`${deleting?.name} will be unassigned from ${deleting?._count?.table ?? 0} table(s) and removed.`}
        confirmLabel="Remove"
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />
    </div>
  );
}

function WaiterForm({ waiter, onDone }: { waiter: Waiter | null; onDone: () => void }) {
  const form = useForm<WaiterInput>({
    resolver: zodResolver(waiterSchema),
    defaultValues: { name: waiter?.name ?? "", phone: waiter?.phone ?? "" },
  });
  const save = useApiMutation(
    (values: WaiterInput) =>
      waiter ? api.patch(`/api/admin/waiters/${waiter.id}`, values) : api.post("/api/admin/waiters", values),
    { success: waiter ? "Waiter updated" : "Waiter added", invalidate: [KEY], onSuccess: onDone }
  );
  const { errors } = form.formState;

  return (
    <form onSubmit={form.handleSubmit((v) => save.mutate(v))} className="flex flex-col gap-6">
      <DialogHeader>
        <DialogTitle>{waiter ? "Edit waiter" : "New waiter"}</DialogTitle>
        <DialogDescription>Phone numbers must be unique.</DialogDescription>
      </DialogHeader>
      <FieldGroup className="gap-4">
        <Field data-invalid={!!errors.name}>
          <FieldLabel htmlFor="name">Full name</FieldLabel>
          <Input id="name" autoFocus placeholder="e.g. Sara Ali" aria-invalid={!!errors.name} {...form.register("name")} />
          <FieldError errors={[errors.name]} />
        </Field>
        <Field data-invalid={!!errors.phone}>
          <FieldLabel htmlFor="phone">Phone</FieldLabel>
          <Input id="phone" type="tel" inputMode="tel" placeholder="09…" aria-invalid={!!errors.phone} {...form.register("phone")} />
          <FieldError errors={[errors.phone]} />
        </Field>
      </FieldGroup>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone} disabled={save.isPending}>
          Cancel
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending && <Loader2 className="animate-spin" />}
          {waiter ? "Save changes" : "Add waiter"}
        </Button>
      </DialogFooter>
    </form>
  );
}
