"use client";

import { useState } from "react";
import { format } from "date-fns";
import { useQuery } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Eye, EyeOff, KeyRound, Loader2, Pencil, Phone, Plus, Trash2 } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { DataTable, useTableState, type Column } from "@/components/data-table";
import { PageHeader } from "@/components/page-header";
import { RowActions } from "@/components/row-actions";
import { useStaff } from "@/components/admin/staff-context";
import { useApiMutation, usePaginatedList } from "@/hooks/use-api";
import { api } from "@/lib/api-client";
import { userCreateSchema, userUpdateSchema, type UserCreateInput, type UserUpdateInput } from "@/lib/zodSchema";
import type { Role, StaffUser } from "@/lib/types";

const KEY = "users";

export default function StaffPage() {
  const { me } = useStaff();
  const table = useTableState();
  const [roleFilter, setRoleFilter] = useState("all");
  const params = { ...table.params, roleId: roleFilter === "all" ? undefined : roleFilter };
  const { data, isLoading, isFetching } = usePaginatedList<StaffUser>(KEY, "/api/admin/users", params);
  const roles = useQuery({ queryKey: ["roles"], queryFn: () => api.get<Role[]>("/api/admin/roles") });

  const [editing, setEditing] = useState<StaffUser | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<StaffUser | null>(null);

  const remove = useApiMutation((id: string) => api.delete(`/api/admin/users/${id}`), {
    success: "Staff member removed",
    invalidate: [KEY, "tables", "roles"],
    onSuccess: () => setDeleting(null),
  });

  const openForm = (u: StaffUser | null) => {
    setEditing(u);
    setFormOpen(true);
  };

  const columns: Column<StaffUser>[] = [
    {
      key: "name",
      header: "Name",
      cell: (u) => (
        <div className="flex items-center gap-3">
          <Avatar className="size-9">
            <AvatarFallback className="bg-primary/10 text-primary">
              {u.username.split(" ").map((p) => p[0]).join("").slice(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="truncate font-medium">
              {u.username} {u.id === me.id && <span className="text-xs font-normal text-muted-foreground">(you)</span>}
            </p>
            <a href={`tel:${u.phone}`} className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
              <Phone className="size-3" /> {u.phone}
            </a>
          </div>
        </div>
      ),
    },
    { key: "role", header: "Role", cell: (u) => <Badge variant="secondary">{u.role.label}</Badge> },
    {
      key: "tables",
      header: "Tables",
      className: "hidden md:table-cell",
      cell: (u) => <span className="tabular-nums">{u._count?.tables ?? 0}</span>,
    },
    {
      key: "status",
      header: "Status",
      cell: (u) =>
        !u.isActive ? (
          <Badge variant="secondary">Inactive</Badge>
        ) : !u.hasPassword ? (
          <Badge variant="secondary" className="bg-warning/15 text-amber-700 dark:text-amber-300">No password</Badge>
        ) : (
          <Badge variant="secondary" className="bg-success/15 text-emerald-700 dark:text-emerald-300">Active</Badge>
        ),
    },
    {
      key: "joined",
      header: "Added",
      className: "hidden lg:table-cell",
      cell: (u) => <span className="text-muted-foreground">{format(new Date(u.createdAt), "MMM d, yyyy")}</span>,
    },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      className: "w-12 text-right",
      cell: (u) => (
        <RowActions
          actions={[
            { label: "Edit", icon: <Pencil />, onSelect: () => openForm(u) },
            ...(u.id === me.id
              ? []
              : [{ label: "Remove", icon: <Trash2 />, destructive: true, separatorBefore: true, onSelect: () => setDeleting(u) }]),
          ]}
        />
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Staff"
        description="Everyone who signs in: admins, managers, cashiers and waiters. Their role decides what they can do."
        actions={
          <Button onClick={() => openForm(null)} disabled={!roles.data}>
            <Plus /> Add staff member
          </Button>
        }
      />

      <DataTable
        columns={columns}
        rows={data?.items}
        rowKey={(u) => u.id}
        pagination={data?.pagination}
        isLoading={isLoading}
        isFetching={isFetching}
        searchPlaceholder="Search by name or phone…"
        emptyTitle="No staff yet"
        emptyDescription="Add your team so they can sign in."
        toolbar={
          <Tabs value={roleFilter} onValueChange={(v) => { setRoleFilter(v); table.onPageChange(1); }}>
            <TabsList className="max-w-full overflow-x-auto max-sm:w-full">
              <TabsTrigger value="all">All</TabsTrigger>
              {roles.data?.map((r) => (
                <TabsTrigger key={r.id} value={r.id}>
                  {r.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        }
        {...table}
      />

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="sm:max-w-md">
          {formOpen && roles.data && (
            <StaffForm key={editing?.id ?? "new"} user={editing} roles={roles.data} isSelf={editing?.id === me.id} onDone={() => setFormOpen(false)} />
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Remove staff member?"
        description={`${deleting?.username} won't be able to sign in anymore. Their tables become unassigned; past orders and payments are kept.`}
        confirmLabel="Remove"
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />
    </div>
  );
}

type FormValues = z.input<typeof userUpdateSchema>;

function StaffForm({
  user,
  roles,
  isSelf,
  onDone,
}: {
  user: StaffUser | null;
  roles: Role[];
  isSelf: boolean;
  onDone: () => void;
}) {
  const [showPassword, setShowPassword] = useState(false);
  const schema = user ? userUpdateSchema : userCreateSchema;
  const form = useForm<FormValues, unknown, UserUpdateInput>({
    resolver: zodResolver(schema) as never,
    defaultValues: {
      username: user?.username ?? "",
      phone: user?.phone ?? "",
      roleId: user?.role.id ?? roles.find((r) => r.name === "waiter")?.id ?? roles[0]?.id ?? "",
      password: "",
      isActive: user?.isActive ?? true,
    },
  });

  const save = useApiMutation(
    (values: UserUpdateInput) =>
      user ? api.patch(`/api/admin/users/${user.id}`, values) : api.post("/api/admin/users", values as UserCreateInput),
    { success: user ? "Staff member updated" : "Staff member added", invalidate: [KEY, "roles"], onSuccess: onDone }
  );
  const { errors } = form.formState;
  const selectedRole = roles.find((r) => r.id === form.watch("roleId"));

  return (
    <form onSubmit={form.handleSubmit((v) => save.mutate(v))} className="flex flex-col gap-6">
      <DialogHeader>
        <DialogTitle>{user ? "Edit staff member" : "New staff member"}</DialogTitle>
        <DialogDescription>They sign in with their phone number and password.</DialogDescription>
      </DialogHeader>

      <FieldGroup className="gap-4">
        <Field data-invalid={!!errors.username}>
          <FieldLabel htmlFor="username">Full name</FieldLabel>
          <Input id="username" autoFocus placeholder="e.g. Sara Ali" aria-invalid={!!errors.username} {...form.register("username")} />
          <FieldError errors={[errors.username]} />
        </Field>
        <Field data-invalid={!!errors.phone}>
          <FieldLabel htmlFor="phone">Phone</FieldLabel>
          <Input id="phone" type="tel" inputMode="tel" placeholder="09…" aria-invalid={!!errors.phone} {...form.register("phone")} />
          <FieldError errors={[errors.phone]} />
        </Field>
        <Field data-invalid={!!errors.roleId}>
          <FieldLabel>Role</FieldLabel>
          <Controller
            control={form.control}
            name="roleId"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange} disabled={isSelf}>
                <SelectTrigger className="w-full" aria-invalid={!!errors.roleId}>
                  <SelectValue placeholder="Select a role" />
                </SelectTrigger>
                <SelectContent>
                  {roles.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          {selectedRole?.description && <FieldDescription>{selectedRole.description}</FieldDescription>}
          {isSelf && <FieldDescription>You can&apos;t change your own role.</FieldDescription>}
          <FieldError errors={[errors.roleId]} />
        </Field>
        <Field data-invalid={!!errors.password}>
          <FieldLabel htmlFor="password">
            <KeyRound className="size-3.5" />
            {user ? (user.hasPassword ? "New password" : "Set a password") : "Password"}
          </FieldLabel>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              className="pr-10"
              placeholder={user?.hasPassword ? "Leave empty to keep the current password" : "At least 8 characters"}
              aria-invalid={!!errors.password}
              {...form.register("password")}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
          <FieldDescription>Stored securely as a bcrypt hash — nobody can read it back.</FieldDescription>
          <FieldError errors={[errors.password]} />
        </Field>
        <Controller
          control={form.control}
          name="isActive"
          render={({ field }) => (
            <FieldLabel htmlFor="isActive">
              <Field orientation="horizontal">
                <FieldContent>
                  <span className="font-medium">Active</span>
                  <FieldDescription>Inactive accounts can&apos;t sign in</FieldDescription>
                </FieldContent>
                <Switch id="isActive" checked={!!field.value} onCheckedChange={field.onChange} disabled={isSelf} />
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
          {user ? "Save changes" : "Add staff member"}
        </Button>
      </DialogFooter>
    </form>
  );
}
