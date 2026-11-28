"use client";

import { useState } from "react";
import { SafeImage as Image } from "@/components/safe-image";
import { format } from "date-fns";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { DataTable, useTableState, type Column } from "@/components/data-table";
import { ImageUpload } from "@/components/image-upload";
import { PageHeader } from "@/components/page-header";
import { RowActions } from "@/components/row-actions";
import { useApiMutation, usePaginatedList } from "@/hooks/use-api";
import { api, toFormData } from "@/lib/api-client";
import { fileUrl } from "@/lib/utils";
import { promotionSchema, type PromotionInput } from "@/lib/zodSchema";
import type { Promotion } from "@/lib/types";

const KEY = "promotions";

export default function PromotionsPage() {
  const table = useTableState();
  const { data, isLoading, isFetching } = usePaginatedList<Promotion>(KEY, "/api/admin/promotions", table.params);

  const [editing, setEditing] = useState<Promotion | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Promotion | null>(null);

  const remove = useApiMutation((id: string) => api.delete(`/api/admin/promotions/${id}`), {
    success: "Promotion deleted",
    invalidate: [KEY],
    onSuccess: () => setDeleting(null),
  });

  const openForm = (p: Promotion | null) => {
    setEditing(p);
    setFormOpen(true);
  };

  const columns: Column<Promotion>[] = [
    {
      key: "promotion",
      header: "Promotion",
      cell: (p) => (
        <div className="flex items-center gap-3">
          <div className="relative aspect-[16/9] w-24 shrink-0 overflow-hidden rounded-lg border bg-muted">
            <Image src={fileUrl(p.photo)} alt="" fill sizes="96px" className="object-cover" />
          </div>
          <div className="min-w-0">
            <p className="truncate font-medium">{p.title || "Untitled"}</p>
            <p className="max-w-[320px] truncate text-xs text-muted-foreground">{p.description || "No description"}</p>
          </div>
        </div>
      ),
    },
    {
      key: "created",
      header: "Created",
      className: "hidden md:table-cell",
      cell: (p) => <span className="text-muted-foreground">{format(new Date(p.createdAt), "MMM d, yyyy")}</span>,
    },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      className: "w-12 text-right",
      cell: (p) => (
        <RowActions
          actions={[
            { label: "Edit", icon: <Pencil />, onSelect: () => openForm(p) },
            { label: "Delete", icon: <Trash2 />, destructive: true, separatorBefore: true, onSelect: () => setDeleting(p) },
          ]}
        />
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Promotions"
        description="Banners shown in the carousel at the top of the guest menu."
        actions={
          <Button onClick={() => openForm(null)}>
            <Plus /> Add promotion
          </Button>
        }
      />

      <DataTable
        columns={columns}
        rows={data?.items}
        rowKey={(p) => p.id}
        pagination={data?.pagination}
        isLoading={isLoading}
        isFetching={isFetching}
        searchPlaceholder="Search promotions…"
        emptyTitle="No promotions yet"
        emptyDescription="Create a banner to highlight offers, events or new dishes."
        {...table}
      />

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
          {formOpen && <PromotionForm key={editing?.id ?? "new"} promotion={editing} onDone={() => setFormOpen(false)} />}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete promotion?"
        description={`"${deleting?.title ?? "This promotion"}" will be removed from the menu.`}
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />
    </div>
  );
}

type PromotionFormValues = z.input<typeof promotionSchema>;

function PromotionForm({ promotion, onDone }: { promotion: Promotion | null; onDone: () => void }) {
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const form = useForm<PromotionFormValues, unknown, PromotionInput>({
    resolver: zodResolver(promotionSchema),
    defaultValues: {
      title: promotion?.title ?? "",
      description: promotion?.description ?? "",
      notify: !promotion,
    },
  });

  const save = useApiMutation(
    (values: PromotionInput) => {
      const body = toFormData(values, { photo });
      return promotion
        ? api.patch(`/api/admin/promotions/${promotion.id}`, body)
        : api.post("/api/admin/promotions", body);
    },
    { success: promotion ? "Promotion updated" : "Promotion published", invalidate: [KEY], onSuccess: onDone }
  );

  const onSubmit = form.handleSubmit((values) => {
    if (!promotion && !photo) {
      setPhotoError("A banner image is required");
      return;
    }
    save.mutate(values);
  });
  const { errors } = form.formState;

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-6">
      <DialogHeader>
        <DialogTitle>{promotion ? "Edit promotion" : "New promotion"}</DialogTitle>
        <DialogDescription>Use a wide image (16:7) for best results.</DialogDescription>
      </DialogHeader>
      <FieldGroup className="gap-4">
        <Field data-invalid={!!photoError}>
          <FieldLabel>Banner image</FieldLabel>
          <ImageUpload
            aspect="wide"
            value={photo}
            onChange={(f) => {
              setPhoto(f);
              setPhotoError(null);
            }}
            currentUrl={promotion?.photo ? fileUrl(promotion.photo) : null}
            invalid={!!photoError}
            disabled={save.isPending}
          />
          {photoError && <FieldError>{photoError}</FieldError>}
        </Field>
        <Field data-invalid={!!errors.title}>
          <FieldLabel htmlFor="title">Title</FieldLabel>
          <Input id="title" placeholder="e.g. Happy hour 5–7pm" aria-invalid={!!errors.title} {...form.register("title")} />
          <FieldError errors={[errors.title]} />
        </Field>
        <Field>
          <FieldLabel htmlFor="description">Description</FieldLabel>
          <Textarea id="description" rows={2} placeholder="A short line shown on the banner" {...form.register("description")} />
        </Field>
        <Controller
          control={form.control}
          name="notify"
          render={({ field }) => (
            <FieldLabel htmlFor="notify">
              <Field orientation="horizontal">
                <FieldContent>
                  <span className="font-medium">Send push notification</span>
                  <FieldDescription>Alert guests who enabled notifications</FieldDescription>
                </FieldContent>
                <Switch id="notify" checked={!!field.value} onCheckedChange={field.onChange} />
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
          {promotion ? "Save changes" : "Publish"}
        </Button>
      </DialogFooter>
    </form>
  );
}
