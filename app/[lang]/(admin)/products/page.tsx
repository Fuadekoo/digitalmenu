"use client";

import { useState } from "react";
import { SafeImage as Image } from "@/components/safe-image";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Loader2, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { DataTable, useTableState, type Column } from "@/components/data-table";
import { ImageUpload } from "@/components/image-upload";
import { PageHeader } from "@/components/page-header";
import { RowActions } from "@/components/row-actions";
import { useApiMutation, useOptions, usePaginatedList } from "@/hooks/use-api";
import { api, toFormData } from "@/lib/api-client";
import { CURRENCY, discountedPrice, fileUrl, formatPrice } from "@/lib/utils";
import { productSchema, type ProductInput } from "@/lib/zodSchema";
import type { Product } from "@/lib/types";

const KEY = "products";

export default function ProductsPage() {
  const table = useTableState();
  const { data, isLoading, isFetching } = usePaginatedList<Product>(KEY, "/api/admin/products", table.params);

  const [editing, setEditing] = useState<Product | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Product | null>(null);

  const remove = useApiMutation((id: string) => api.delete(`/api/admin/products/${id}`), {
    success: "Product deleted",
    invalidate: [KEY],
    onSuccess: () => setDeleting(null),
  });

  const openForm = (product: Product | null) => {
    setEditing(product);
    setFormOpen(true);
  };

  const columns: Column<Product>[] = [
    {
      key: "product",
      header: "Product",
      cell: (p) => (
        <div className="flex items-center gap-3">
          <div className="relative size-11 shrink-0 overflow-hidden rounded-lg border bg-muted">
            <Image src={fileUrl(p.photo)} alt="" fill sizes="44px" className="object-cover" />
          </div>
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 font-medium">
              <span className="truncate">{p.name}</span>
              {p.isFeatured && <Star className="size-3.5 shrink-0 fill-amber-400 text-amber-400" aria-label="Featured" />}
            </p>
            <p className="max-w-[260px] truncate text-xs text-muted-foreground">{p.description || "No description"}</p>
          </div>
        </div>
      ),
    },
    {
      key: "category",
      header: "Category",
      className: "hidden lg:table-cell",
      cell: (p) => <Badge variant="outline">{p.category?.cname ?? "—"}</Badge>,
    },
    {
      key: "price",
      header: "Price",
      cell: (p) =>
        p.discount > 0 ? (
          <div className="tabular-nums">
            <p className="font-medium">{formatPrice(discountedPrice(p.price, p.discount))}</p>
            <p className="text-xs text-muted-foreground">
              <span className="line-through">{formatPrice(p.price)}</span> · −{p.discount}%
            </p>
          </div>
        ) : (
          <span className="font-medium tabular-nums">{formatPrice(p.price)}</span>
        ),
    },
    {
      key: "stock",
      header: "Stock",
      className: "hidden md:table-cell",
      cell: (p) => <span className="tabular-nums">{p.quantity}</span>,
    },
    {
      key: "status",
      header: "Status",
      cell: (p) =>
        p.isAvailable ? (
          <Badge variant="secondary" className="bg-success/15 text-emerald-700 dark:text-emerald-300">Available</Badge>
        ) : (
          <Badge variant="secondary">Hidden</Badge>
        ),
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
        title="Products"
        description="Everything guests can order from your menu."
        actions={
          <Button onClick={() => openForm(null)}>
            <Plus /> Add product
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
        searchPlaceholder="Search products…"
        emptyTitle="No products yet"
        emptyDescription="Add your first dish or drink to start taking orders."
        {...table}
      />

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
          {formOpen && <ProductForm key={editing?.id ?? "new"} product={editing} onDone={() => setFormOpen(false)} />}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete product?"
        description={`"${deleting?.name}" will be removed from the menu. Products that appear in past orders cannot be deleted — hide them instead.`}
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />
    </div>
  );
}

type ProductFormValues = z.input<typeof productSchema>;

function ProductForm({ product, onDone }: { product: Product | null; onDone: () => void }) {
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const categories = useOptions<{ id: string; cname: string }>("categories", "/api/admin/categories");

  const form = useForm<ProductFormValues, unknown, ProductInput>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      name: product?.name ?? "",
      description: product?.description ?? "",
      price: product?.price ?? ("" as unknown as number),
      discount: product?.discount ?? 0,
      quantity: product?.quantity ?? 0,
      isAvailable: product?.isAvailable ?? true,
      isFeatured: product?.isFeatured ?? false,
      categoryId: product?.categoryId ?? "",
    },
  });

  const save = useApiMutation(
    (values: ProductInput) => {
      const body = toFormData(values, { photo });
      return product ? api.patch(`/api/admin/products/${product.id}`, body) : api.post("/api/admin/products", body);
    },
    { success: product ? "Product updated" : "Product created", invalidate: [KEY], onSuccess: onDone }
  );

  const onSubmit = form.handleSubmit((values) => {
    if (!product && !photo) {
      setPhotoError("A product photo is required");
      return;
    }
    save.mutate(values);
  });

  const { errors } = form.formState;

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-6">
      <DialogHeader>
        <DialogTitle>{product ? "Edit product" : "New product"}</DialogTitle>
        <DialogDescription>Prices are in {CURRENCY}. The discount is applied automatically on the menu and at checkout.</DialogDescription>
      </DialogHeader>

      <div className="grid gap-6 md:grid-cols-[1fr_1.2fr]">
        <Field data-invalid={!!photoError}>
          <FieldLabel>Photo</FieldLabel>
          <ImageUpload
            value={photo}
            onChange={(f) => {
              setPhoto(f);
              setPhotoError(null);
            }}
            currentUrl={product?.photo ? fileUrl(product.photo) : null}
            invalid={!!photoError}
            disabled={save.isPending}
          />
          {photoError && <FieldError>{photoError}</FieldError>}
        </Field>

        <FieldGroup className="gap-4">
          <Field data-invalid={!!errors.name}>
            <FieldLabel htmlFor="name">Name</FieldLabel>
            <Input id="name" placeholder="e.g. Margherita pizza" aria-invalid={!!errors.name} {...form.register("name")} />
            <FieldError errors={[errors.name]} />
          </Field>

          <Field data-invalid={!!errors.categoryId}>
            <FieldLabel>Category</FieldLabel>
            <Controller
              control={form.control}
              name="categoryId"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange} disabled={categories.isLoading}>
                  <SelectTrigger className="w-full" aria-invalid={!!errors.categoryId}>
                    <SelectValue placeholder={categories.isLoading ? "Loading…" : "Select a category"} />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.data?.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.cname}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            <FieldError errors={[errors.categoryId]} />
          </Field>

          <Field>
            <FieldLabel htmlFor="description">Description</FieldLabel>
            <Textarea id="description" rows={3} placeholder="Ingredients, size, spice level…" {...form.register("description")} />
          </Field>
        </FieldGroup>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Field data-invalid={!!errors.price}>
          <FieldLabel htmlFor="price">Price</FieldLabel>
          <Input id="price" type="number" step="0.01" min="0" inputMode="decimal" aria-invalid={!!errors.price} {...form.register("price")} />
          <FieldError errors={[errors.price]} />
        </Field>
        <Field data-invalid={!!errors.discount}>
          <FieldLabel htmlFor="discount">Discount (%)</FieldLabel>
          <Input id="discount" type="number" step="1" min="0" max="100" inputMode="numeric" aria-invalid={!!errors.discount} {...form.register("discount")} />
          <FieldError errors={[errors.discount]} />
        </Field>
        <Field data-invalid={!!errors.quantity}>
          <FieldLabel htmlFor="quantity">Stock</FieldLabel>
          <Input id="quantity" type="number" step="1" min="0" inputMode="numeric" aria-invalid={!!errors.quantity} {...form.register("quantity")} />
          <FieldError errors={[errors.quantity]} />
        </Field>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Controller
          control={form.control}
          name="isAvailable"
          render={({ field }) => (
            <FieldLabel htmlFor="isAvailable">
              <Field orientation="horizontal">
                <FieldContent>
                  <span className="font-medium">Available</span>
                  <FieldDescription>Show on the guest menu</FieldDescription>
                </FieldContent>
                <Switch id="isAvailable" checked={!!field.value} onCheckedChange={field.onChange} />
              </Field>
            </FieldLabel>
          )}
        />
        <Controller
          control={form.control}
          name="isFeatured"
          render={({ field }) => (
            <FieldLabel htmlFor="isFeatured">
              <Field orientation="horizontal">
                <FieldContent>
                  <span className="font-medium">Featured</span>
                  <FieldDescription>Highlight at the top</FieldDescription>
                </FieldContent>
                <Switch id="isFeatured" checked={!!field.value} onCheckedChange={field.onChange} />
              </Field>
            </FieldLabel>
          )}
        />
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone} disabled={save.isPending}>
          Cancel
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending && <Loader2 className="animate-spin" />}
          {product ? "Save changes" : "Create product"}
        </Button>
      </DialogFooter>
    </form>
  );
}
