"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Building2, Landmark, Loader2, MapPin, QrCode, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { ImageUpload } from "@/components/image-upload";
import { PageHeader } from "@/components/page-header";
import { useApiMutation } from "@/hooks/use-api";
import { api, toFormData } from "@/lib/api-client";
import { fileUrl } from "@/lib/utils";
import { organizationSchema, type OrganizationInput } from "@/lib/zodSchema";
import type { Organization } from "@/lib/types";

export default function OrganizationPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["organization"],
    queryFn: () => api.get<Organization>("/api/admin/organization"),
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Hotel profile" description="Your hotel's details, shown to guests on the menu and used for payments." />
      {isLoading || !data ? (
        <div className="space-y-4">
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-48 rounded-xl" />
        </div>
      ) : (
        <OrganizationForm org={data} />
      )}
    </div>
  );
}

type FormValues = z.input<typeof organizationSchema>;

function OrganizationForm({ org }: { org: Organization }) {
  const [logo, setLogo] = useState<File | null>(null);
  const [cover, setCover] = useState<File | null>(null);
  const form = useForm<FormValues, unknown, OrganizationInput>({
    resolver: zodResolver(organizationSchema),
    defaultValues: Object.fromEntries(
      Object.keys(organizationSchema.shape).map((k) => [k, (org as unknown as Record<string, string | null>)[k] ?? ""])
    ) as FormValues,
  });
  const { errors, isDirty } = form.formState;

  const save = useApiMutation(
    (values: OrganizationInput) =>
      api.patch<Organization>("/api/admin/organization", toFormData(values, { logo, coverPhoto: cover })),
    {
      success: "Hotel profile saved",
      invalidate: ["organization"],
      onSuccess: (saved) => {
        setLogo(null);
        setCover(null);
        form.reset(form.getValues());
        // The sidebar shows the name and logo (rendered on the server).
        if (saved.name !== org.name || logo) window.location.reload();
      },
    }
  );

  const text = (name: keyof FormValues, label: string, props: React.ComponentProps<typeof Input> = {}, hint?: string) => (
    <Field data-invalid={!!errors[name]}>
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
      <Input id={name} aria-invalid={!!errors[name]} {...props} {...form.register(name)} />
      {hint && <FieldDescription>{hint}</FieldDescription>}
      <FieldError errors={[errors[name]]} />
    </Field>
  );

  return (
    <form onSubmit={form.handleSubmit((v) => save.mutate(v))} className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Building2 className="size-4" /> Identity</CardTitle>
          <CardDescription>Name, logo and description guests see.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-6 md:grid-cols-[220px_1fr]">
          <div className="space-y-4">
            <Field>
              <FieldLabel>Logo</FieldLabel>
              <ImageUpload value={logo} onChange={setLogo} currentUrl={org.logo ? fileUrl(org.logo) : null} disabled={save.isPending} />
            </Field>
          </div>
          <FieldGroup className="gap-4">
            {text("name", "Hotel name", { placeholder: "e.g. Sheger Hotel" })}
            {text("tagline", "Tagline", { placeholder: "e.g. Fresh food, served fast" })}
            <Field>
              <FieldLabel htmlFor="description">About</FieldLabel>
              <Textarea id="description" rows={3} placeholder="A short introduction" {...form.register("description")} />
            </Field>
            <Field>
              <FieldLabel>Cover photo</FieldLabel>
              <ImageUpload aspect="wide" value={cover} onChange={setCover} currentUrl={org.coverPhoto ? fileUrl(org.coverPhoto) : null} disabled={save.isPending} />
            </Field>
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><MapPin className="size-4" /> Contact & location</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          {text("phone", "Phone", { type: "tel", placeholder: "+251 …" })}
          {text("email", "Email", { type: "email", placeholder: "info@hotel.com" })}
          {text("address", "Address", { placeholder: "Street, building" })}
          {text("city", "City")}
          {text("country", "Country")}
          {text("openingHours", "Opening hours", { placeholder: "Mon–Sun 7:00–23:00" })}
          {text("website", "Website", { placeholder: "https://…" })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Share2 className="size-4" /> Social</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          {text("telegram", "Telegram", { placeholder: "@yourhotel" })}
          {text("facebook", "Facebook", { placeholder: "facebook.com/…" })}
          {text("instagram", "Instagram", { placeholder: "@yourhotel" })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Landmark className="size-4" /> Bank transfer details</CardTitle>
          <CardDescription>Shown to guests who choose to pay by bank transfer and upload a receipt.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          {text("bankName", "Bank", { placeholder: "e.g. Commercial Bank of Ethiopia" })}
          {text("bankAccountName", "Account name")}
          {text("bankAccountNumber", "Account number", { inputMode: "numeric" })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><QrCode className="size-4" /> Table QR passcode</CardTitle>
          <CardDescription>The secret part of every table&apos;s QR link.</CardDescription>
        </CardHeader>
        <CardContent className="max-w-sm">
          {text("clientPassCode", "Passcode", { className: "font-mono" }, "Changing it makes all printed table QR codes stop working — reprint them afterwards.")}
        </CardContent>
      </Card>

      <div className="sticky bottom-4 z-10 flex justify-end">
        <Button type="submit" size="lg" className="shadow-lg" disabled={save.isPending || (!isDirty && !logo && !cover)}>
          {save.isPending && <Loader2 className="animate-spin" />}
          Save changes
        </Button>
      </div>
    </form>
  );
}
