"use client";

import { useState } from "react";
import { SafeImage as Image } from "@/components/safe-image";
import { format } from "date-fns";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { DataTable, useTableState, type Column } from "@/components/data-table";
import { ImageUpload } from "@/components/image-upload";
import { PageHeader } from "@/components/page-header";
import { RowActions } from "@/components/row-actions";
import { useApiMutation, usePaginatedList } from "@/hooks/use-api";
import { api, toFormData } from "@/lib/api-client";
import { fileUrl } from "@/lib/utils";
import { categorySchema, type CategoryInput } from "@/lib/zodSchema";
import type { Category } from "@/lib/types";

const KEY = "categories";

export default function CategoriesPage() {
  const table = useTableState();
  const { data, isLoading, isFetching } = usePaginatedList<Category>(KEY, "/api/admin/categories", table.params);

  const [editing, setEditing] = useState<Category | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Category | null>(null);

  const remove = useApiMutation((id: string) => api.delete(`/api/admin/categories/${id}`), {
    success: "Category deleted",
    invalidate: [KEY],
    onSuccess: () => setDeleting(null),
  });

  const openForm = (category: Category | null) => {
    setEditing(category);
    setFormOpen(true);
  };

  const columns: Column<Category>[] = [
    {
      key: "category",
      header: "Category",
      cell: (c) => (
        <div className="flex items-center gap-3">
          <div className="relative size-10 shrink-0 overflow-hidden rounded-lg border bg-muted">
            <Image src={fileUrl(c.photo)} alt="" fill sizes="40px" className="object-cover" />
          </div>
          <span className="font-medium">{c.cname}</span>
        </div>
      ),
    },
    {
      key: "products",
      header: "Products",
      cell: (c) => <Badge variant="secondary">{c._count?.product ?? 0}</Badge>,
    },
    {
      key: "created",
      header: "Created",
      className: "hidden md:table-cell",
      cell: (c) => <span className="text-muted-foreground">{format(new Date(c.createdAt), "MMM d, yyyy")}</span>,
    },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      className: "w-12 text-right",
      cell: (c) => (
        <RowActions
          actions={[
            { label: "Edit", icon: <Pencil />, onSelect: () => openForm(c) },
            { label: "Delete", icon: <Trash2 />, destructive: true, separatorBefore: true, onSelect: () => setDeleting(c) },
          ]}
        />
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Categories"
        description="Group your menu items so guests can find them quickly."
        actions={
          <Button onClick={() => openForm(null)}>
            <Plus /> Add category
          </Button>
        }
      />

      <DataTable
        columns={columns}
        rows={data?.items}
        rowKey={(c) => c.id}
        pagination={data?.pagination}
        isLoading={isLoading}
        isFetching={isFetching}
        searchPlaceholder="Search categories…"
        emptyTitle="No categories yet"
        emptyDescription="Create your first category, like Breakfast, Pizza or Drinks."
        {...table}
      />

      <CategoryFormDialog open={formOpen} onOpenChange={setFormOpen} category={editing} />

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete category?"
        description={
          (deleting?._count?.product ?? 0) > 0
            ? `"${deleting?.cname}" still has ${deleting?._count?.product} product(s). Move or delete them first.`
            : `"${deleting?.cname}" will be permanently removed.`
        }
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />
    </div>
  );
}

function CategoryFormDialog({
  open,
  onOpenChange,
  category,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  category: Category | null;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {/* Remount the form for each record so it starts from fresh values. */}
        {open && <CategoryForm key={category?.id ?? "new"} category={category} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function CategoryForm({ category, onDone }: { category: Category | null; onDone: () => void }) {
  const [photo, setPhoto] = useState<File | null>(null);
  const form = useForm<CategoryInput>({
    resolver: zodResolver(categorySchema),
    defaultValues: { cname: category?.cname ?? "" },
  });

  const save = useApiMutation(
    (values: CategoryInput) => {
      const body = toFormData(values, { photo });
      return category
        ? api.patch(`/api/admin/categories/${category.id}`, body)
        : api.post("/api/admin/categories", body);
    },
    { success: category ? "Category updated" : "Category created", invalidate: [KEY], onSuccess: onDone }
  );

  const { errors } = form.formState;

  return (
    <form onSubmit={form.handleSubmit((v) => save.mutate(v))} className="flex flex-col gap-6">
      <DialogHeader>
        <DialogTitle>{category ? "Edit category" : "New category"}</DialogTitle>
        <DialogDescription>Categories appear as filters on the guest menu.</DialogDescription>
      </DialogHeader>

      <FieldGroup>
        <Field data-invalid={!!errors.cname}>
          <FieldLabel htmlFor="cname">Name</FieldLabel>
          <Input id="cname" placeholder="e.g. Breakfast" autoFocus aria-invalid={!!errors.cname} {...form.register("cname")} />
          <FieldError errors={[errors.cname]} />
        </Field>
        <Field>
          <FieldLabel>Photo</FieldLabel>
          <ImageUpload
            value={photo}
            onChange={setPhoto}
            currentUrl={category?.photo ? fileUrl(category.photo) : null}
            disabled={save.isPending}
          />
        </Field>
      </FieldGroup>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone} disabled={save.isPending}>
          Cancel
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending && <Loader2 className="animate-spin" />}
          {category ? "Save changes" : "Create category"}
        </Button>
      </DialogFooter>
    </form>
  );
}
