"use client";

import { useState } from "react";
import Image from "next/image";
import { useQuery } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import QRCode from "qrcode";
import { toast } from "sonner";
import { Copy, Download, Loader2, Pencil, Plus, QrCode, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { DataTable, useTableState, type Column } from "@/components/data-table";
import { PageHeader } from "@/components/page-header";
import { RowActions } from "@/components/row-actions";
import { useApiMutation, useOptions, usePaginatedList } from "@/hooks/use-api";
import { api, errorMessage } from "@/lib/api-client";
import { tableSchema, type TableInput } from "@/lib/zodSchema";
import type { Table } from "@/lib/types";

const KEY = "tables";
const NO_WAITER = "__none__";

export default function TablesPage() {
  const table = useTableState();
  const { data, isLoading, isFetching } = usePaginatedList<Table>(KEY, "/api/admin/tables", table.params);

  const [editing, setEditing] = useState<Table | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Table | null>(null);
  const [qrTable, setQrTable] = useState<Table | null>(null);

  const remove = useApiMutation((id: string) => api.delete(`/api/admin/tables/${id}`), {
    success: "Table deleted",
    invalidate: [KEY],
    onSuccess: () => setDeleting(null),
  });

  const openForm = (t: Table | null) => {
    setEditing(t);
    setFormOpen(true);
  };

  const columns: Column<Table>[] = [
    {
      key: "number",
      header: "No.",
      className: "w-16",
      cell: (t) => (
        <span className="inline-flex size-8 items-center justify-center rounded-lg bg-primary/10 font-semibold text-primary tabular-nums">
          {t.tNumber}
        </span>
      ),
    },
    { key: "name", header: "Table", cell: (t) => <span className="font-medium">{t.name}</span> },
    {
      key: "room",
      header: "Room / area",
      className: "hidden sm:table-cell",
      cell: (t) => t.roomNumber || <span className="text-muted-foreground">—</span>,
    },
    {
      key: "waiter",
      header: "Waiter",
      cell: (t) =>
        t.waiter ? <Badge variant="secondary">{t.waiter.username}</Badge> : <span className="text-sm text-muted-foreground">Unassigned</span>,
    },
    {
      key: "qr",
      header: "QR code",
      className: "hidden md:table-cell",
      cell: (t) => (
        <Button variant="outline" size="sm" onClick={() => setQrTable(t)}>
          <QrCode /> View
        </Button>
      ),
    },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      className: "w-12 text-right",
      cell: (t) => (
        <RowActions
          actions={[
            { label: "QR code", icon: <QrCode />, onSelect: () => setQrTable(t) },
            { label: "Edit", icon: <Pencil />, onSelect: () => openForm(t) },
            { label: "Delete", icon: <Trash2 />, destructive: true, separatorBefore: true, onSelect: () => setDeleting(t) },
          ]}
        />
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Tables"
        description="Each table gets a unique QR code that opens your menu."
        actions={
          <Button onClick={() => openForm(null)}>
            <Plus /> Add table
          </Button>
        }
      />

      <DataTable
        mobilePrimaryKey="name"
        columns={columns}
        rows={data?.items}
        rowKey={(t) => t.id}
        pagination={data?.pagination}
        isLoading={isLoading}
        isFetching={isFetching}
        searchPlaceholder="Search by name, number or room…"
        emptyTitle="No tables yet"
        emptyDescription="Add your tables, then print their QR codes."
        {...table}
      />

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="sm:max-w-md">
          {formOpen && <TableForm key={editing?.id ?? "new"} table={editing} onDone={() => setFormOpen(false)} />}
        </DialogContent>
      </Dialog>

      <QrDialog table={qrTable} onOpenChange={(o) => !o && setQrTable(null)} />

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete table?"
        description={`"${deleting?.name}" and its QR code will stop working. Tables with past orders cannot be deleted.`}
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />
    </div>
  );
}

type TableFormValues = z.input<typeof tableSchema>;

function TableForm({ table, onDone }: { table: Table | null; onDone: () => void }) {
  const waiters = useOptions<{ id: string; username: string; role: { name: string; label: string } }>("users", "/api/admin/users");
  const form = useForm<TableFormValues, unknown, TableInput>({
    resolver: zodResolver(tableSchema),
    defaultValues: {
      name: table?.name ?? "",
      tNumber: table?.tNumber ?? ("" as unknown as number),
      roomNumber: table?.roomNumber ?? "",
      waiterId: table?.waiterId ?? null,
    },
  });

  const save = useApiMutation(
    (values: TableInput) =>
      table ? api.patch(`/api/admin/tables/${table.id}`, values) : api.post("/api/admin/tables", values),
    { success: table ? "Table updated" : "Table created", invalidate: [KEY], onSuccess: onDone }
  );
  const { errors } = form.formState;

  return (
    <form onSubmit={form.handleSubmit((v) => save.mutate(v))} className="flex flex-col gap-6">
      <DialogHeader>
        <DialogTitle>{table ? "Edit table" : "New table"}</DialogTitle>
        <DialogDescription>Table numbers must be unique.</DialogDescription>
      </DialogHeader>

      <FieldGroup className="gap-4">
        <div className="grid grid-cols-[1fr_7rem] gap-3">
          <Field data-invalid={!!errors.name}>
            <FieldLabel htmlFor="name">Name</FieldLabel>
            <Input id="name" placeholder="e.g. Window 1" autoFocus aria-invalid={!!errors.name} {...form.register("name")} />
            <FieldError errors={[errors.name]} />
          </Field>
          <Field data-invalid={!!errors.tNumber}>
            <FieldLabel htmlFor="tNumber">Number</FieldLabel>
            <Input id="tNumber" type="number" min={1} inputMode="numeric" aria-invalid={!!errors.tNumber} {...form.register("tNumber")} />
            <FieldError errors={[errors.tNumber]} />
          </Field>
        </div>
        <Field>
          <FieldLabel htmlFor="roomNumber">Room / area (optional)</FieldLabel>
          <Input id="roomNumber" placeholder="e.g. Terrace" {...form.register("roomNumber")} />
        </Field>
        <Field>
          <FieldLabel>Waiter (optional)</FieldLabel>
          <FieldDescription>The waiter sees and takes orders for this table. Add waiters on the Staff page.</FieldDescription>
          <Controller
            control={form.control}
            name="waiterId"
            render={({ field }) => (
              <Select
                value={field.value ?? NO_WAITER}
                onValueChange={(v) => field.onChange(v === NO_WAITER ? null : v)}
                disabled={waiters.isLoading}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Unassigned" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_WAITER}>Unassigned</SelectItem>
                  {waiters.data?.map((w) => (
                    <SelectItem key={w.id} value={w.id}>
                      {w.username}
                      {w.role.name !== "waiter" && <span className="text-muted-foreground"> · {w.role.label}</span>}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </Field>
      </FieldGroup>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone} disabled={save.isPending}>
          Cancel
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending && <Loader2 className="animate-spin" />}
          {table ? "Save changes" : "Create table"}
        </Button>
      </DialogFooter>
    </form>
  );
}

function QrDialog({ table, onOpenChange }: { table: Table | null; onOpenChange: (open: boolean) => void }) {
  const { data, isLoading, error } = useQuery({
    queryKey: ["table-qr", table?.id],
    enabled: !!table,
    queryFn: async () => {
      const { url } = await api.get<{ url: string }>(`/api/admin/tables/${table!.id}/qrcode`);
      const image = await QRCode.toDataURL(url, { width: 512, margin: 1, errorCorrectionLevel: "M" });
      return { url, image };
    },
  });
  const [downloading, setDownloading] = useState(false);

  const downloadPdf = async () => {
    if (!table || !data) return;
    setDownloading(true);
    try {
      const { default: jsPDF } = await import("jspdf");
      const doc = new jsPDF({ unit: "mm", format: "a5" });
      const w = doc.internal.pageSize.getWidth();
      doc.setFillColor(249, 115, 22);
      doc.rect(0, 0, w, 28, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(20);
      doc.text("Scan to order", w / 2, 17, { align: "center" });
      doc.setTextColor(30, 30, 30);
      doc.setFontSize(16);
      doc.text(`${table.name}  ·  Table ${table.tNumber}`, w / 2, 44, { align: "center" });
      if (table.roomNumber) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(11);
        doc.text(table.roomNumber, w / 2, 51, { align: "center" });
      }
      const size = 90;
      doc.addImage(data.image, "PNG", (w - size) / 2, 58, size, size);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(110, 110, 110);
      doc.text("Point your phone camera at the code to open the menu.", w / 2, 160, { align: "center" });
      doc.save(`table-${table.tNumber}-qr.pdf`);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Dialog open={!!table} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>
            {table?.name} · Table {table?.tNumber}
          </DialogTitle>
          <DialogDescription>Guests scan this code to open the menu for this table.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col items-center gap-3">
          {isLoading ? (
            <Skeleton className="size-64 rounded-xl" />
          ) : error ? (
            <p className="py-10 text-center text-sm text-destructive">{errorMessage(error)}</p>
          ) : data ? (
            <>
              <div className="rounded-xl border bg-white p-3">
                <Image src={data.image} alt="Table QR code" width={256} height={256} unoptimized />
              </div>
              <button
                type="button"
                onClick={() => navigator.clipboard.writeText(data.url).then(() => toast.success("Link copied"))}
                className="flex max-w-full items-center gap-1.5 truncate rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-muted"
              >
                <Copy className="size-3 shrink-0" />
                <span className="truncate">{data.url}</span>
              </button>
            </>
          ) : null}
        </div>
        <DialogFooter>
          {data && (
            <Button variant="outline" asChild>
              <a href={data.image} download={`table-${table?.tNumber}-qr.png`}>
                <Download /> PNG
              </a>
            </Button>
          )}
          <Button onClick={downloadPdf} disabled={!data || downloading}>
            {downloading ? <Loader2 className="animate-spin" /> : <Download />} Printable PDF
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
