import { CheckCircle2, Clock, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const STYLES: Record<string, { label: string; className: string; Icon: typeof Clock }> = {
  pending: {
    label: "Pending",
    className: "bg-warning/15 text-amber-700 dark:text-amber-300",
    Icon: Clock,
  },
  confirmed: {
    label: "Confirmed",
    className: "bg-success/15 text-emerald-700 dark:text-emerald-300",
    Icon: CheckCircle2,
  },
  approved: {
    label: "Confirmed",
    className: "bg-success/15 text-emerald-700 dark:text-emerald-300",
    Icon: CheckCircle2,
  },
  rejected: {
    label: "Rejected",
    className: "bg-destructive/10 text-destructive",
    Icon: XCircle,
  },
};

export function OrderStatusBadge({ status, className }: { status: string; className?: string }) {
  const style = STYLES[status.toLowerCase()] ?? {
    label: status,
    className: "bg-muted text-muted-foreground",
    Icon: Clock,
  };
  return (
    <Badge variant="secondary" className={cn("gap-1 capitalize", style.className, className)}>
      <style.Icon />
      {style.label}
    </Badge>
  );
}
