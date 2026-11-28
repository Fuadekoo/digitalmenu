"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Check, Loader2, Lock, Pencil, Plus, ShieldCheck, Trash2, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { PageHeader } from "@/components/page-header";
import { useApiMutation } from "@/hooks/use-api";
import { api } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { roleSchema, type RoleInput } from "@/lib/zodSchema";
import type { PermissionRow, Role } from "@/lib/types";

export default function RolesPage() {
  const roles = useQuery({ queryKey: ["roles"], queryFn: () => api.get<Role[]>("/api/admin/roles") });
  const permissions = useQuery({ queryKey: ["permissions"], queryFn: () => api.get<PermissionRow[]>("/api/admin/permissions") });
  const [editing, setEditing] = useState<Role | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Role | null>(null);

  const remove = useApiMutation((id: string) => api.delete(`/api/admin/roles/${id}`), {
    success: "Role deleted",
    invalidate: ["roles"],
    onSuccess: () => setDeleting(null),
  });

  const labelOf = useMemo(() => new Map(permissions.data?.map((p) => [p.key, p.label])), [permissions.data]);
  const openForm = (r: Role | null) => {
    setEditing(r);
    setFormOpen(true);
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Roles & permissions"
        description="A role is a set of permissions. Every staff member has exactly one role."
        actions={
          <Button onClick={() => openForm(null)} disabled={!permissions.data}>
            <Plus /> New role
          </Button>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {roles.isLoading
          ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-56 rounded-xl" />)
          : roles.data?.map((role) => {
              const isAdmin = role.name === "admin";
              return (
                <Card key={role.id} className="flex flex-col">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      {isAdmin ? <ShieldCheck className="size-4 text-primary" /> : null}
                      {role.label}
                    </CardTitle>
                    <CardDescription>{role.description || "No description"}</CardDescription>
                    <CardAction className="flex gap-1">
                      <Button variant="ghost" size="icon-sm" onClick={() => openForm(role)} aria-label={`Edit ${role.label}`}>
                        <Pencil />
                      </Button>
                      {!role.isSystem && (
                        <Button variant="ghost" size="icon-sm" onClick={() => setDeleting(role)} aria-label={`Delete ${role.label}`}>
                          <Trash2 />
                        </Button>
                      )}
                    </CardAction>
                  </CardHeader>
                  <CardContent className="flex flex-1 flex-col gap-3">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Users className="size-3.5" /> {role._count.users} staff
                      </span>
                      {role.isSystem && (
                        <Badge variant="outline" className="gap-1">
                          <Lock /> Built-in
                        </Badge>
                      )}
                    </div>
                    <ul className="space-y-1 text-sm">
                      {(isAdmin ? ["*"] : role.permissions).slice(0, 6).map((key) => (
                        <li key={key} className="flex items-start gap-2">
                          <Check className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />
                          <span>{key === "*" ? "Everything" : labelOf.get(key) ?? key}</span>
                        </li>
                      ))}
                      {!isAdmin && role.permissions.length > 6 && (
                        <li className="pl-5 text-xs text-muted-foreground">+{role.permissions.length - 6} more</li>
                      )}
                      {!isAdmin && role.permissions.length === 0 && (
                        <li className="text-muted-foreground">No permissions</li>
                      )}
                    </ul>
                  </CardContent>
                </Card>
              );
            })}
      </div>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-xl">
          {formOpen && permissions.data && (
            <RoleForm key={editing?.id ?? "new"} role={editing} permissions={permissions.data} onDone={() => setFormOpen(false)} />
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete the "${deleting?.label}" role?`}
        description={
          deleting && deleting._count.users > 0
            ? `${deleting._count.users} staff member(s) still have this role. Give them another role first.`
            : "This role will be permanently removed."
        }
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />
    </div>
  );
}

type FormValues = z.input<typeof roleSchema>;

function RoleForm({ role, permissions, onDone }: { role: Role | null; permissions: PermissionRow[]; onDone: () => void }) {
  const isAdmin = role?.name === "admin";
  const form = useForm<FormValues, unknown, RoleInput>({
    resolver: zodResolver(roleSchema),
    defaultValues: {
      label: role?.label ?? "",
      description: role?.description ?? "",
      permissions: isAdmin ? permissions.map((p) => p.key) : role?.permissions ?? [],
    },
  });
  const selected = new Set(form.watch("permissions") ?? []);
  const groups = useMemo(() => {
    const map = new Map<string, PermissionRow[]>();
    for (const p of permissions) map.set(p.group, [...(map.get(p.group) ?? []), p]);
    return [...map.entries()];
  }, [permissions]);

  const toggle = (key: string, on: boolean) => {
    const next = new Set(selected);
    if (on) next.add(key);
    else next.delete(key);
    form.setValue("permissions", [...next], { shouldDirty: true });
  };

  const save = useApiMutation(
    (values: RoleInput) => (role ? api.patch(`/api/admin/roles/${role.id}`, values) : api.post("/api/admin/roles", values)),
    { success: role ? "Role updated" : "Role created", invalidate: ["roles"], onSuccess: onDone }
  );
  const { errors } = form.formState;

  return (
    <form onSubmit={form.handleSubmit((v) => save.mutate(v))} className="flex flex-col gap-6">
      <DialogHeader>
        <DialogTitle>{role ? `Edit ${role.label}` : "New role"}</DialogTitle>
        <DialogDescription>
          {isAdmin
            ? "Administrators always have every permission, so they can never lock themselves out."
            : "Choose what people with this role can do. Changes apply on their next page load."}
        </DialogDescription>
      </DialogHeader>

      <FieldGroup className="gap-4">
        <Field data-invalid={!!errors.label}>
          <FieldLabel htmlFor="label">Name</FieldLabel>
          <Input id="label" placeholder="e.g. Head waiter" disabled={role?.isSystem} aria-invalid={!!errors.label} {...form.register("label")} />
          <FieldError errors={[errors.label]} />
        </Field>
        <Field>
          <FieldLabel htmlFor="description">Description</FieldLabel>
          <Textarea id="description" rows={2} placeholder="What is this role for?" {...form.register("description")} />
        </Field>
      </FieldGroup>

      <div className="space-y-4">
        {groups.map(([group, items]) => (
          <div key={group} className="rounded-xl border">
            <p className="border-b bg-muted/40 px-4 py-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">{group}</p>
            <ul className="divide-y">
              {items.map((p) => (
                <li key={p.key}>
                  <label className={cn("flex items-center justify-between gap-4 px-4 py-3 text-sm", !isAdmin && "cursor-pointer hover:bg-muted/40")}>
                    <span>
                      <span className="font-medium">{p.label}</span>
                      <span className="block font-mono text-xs text-muted-foreground">{p.key}</span>
                    </span>
                    <Switch checked={selected.has(p.key)} onCheckedChange={(on) => toggle(p.key, on)} disabled={isAdmin} />
                  </label>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone} disabled={save.isPending}>
          Cancel
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending && <Loader2 className="animate-spin" />}
          {role ? "Save changes" : "Create role"}
        </Button>
      </DialogFooter>
    </form>
  );
}
