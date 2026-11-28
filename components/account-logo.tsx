import { Landmark, Smartphone } from "lucide-react";
import { SafeImage as Image } from "@/components/safe-image";
import { cn, fileUrl } from "@/lib/utils";
import type { BankAccount } from "@/lib/types";

/** Logo of a bank / mobile-money account, or a generic icon. */
export function AccountLogo({
  account,
  className,
}: {
  account: Pick<BankAccount, "logo" | "type" | "bankName">;
  className?: string;
}) {
  const Icon = account.type === "mobile_money" ? Smartphone : Landmark;
  return (
    <div
      className={cn(
        "relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-background",
        className
      )}
    >
      {account.logo ? (
        <Image src={fileUrl(account.logo)} alt={account.bankName} fill sizes="40px" className="object-contain p-1" />
      ) : (
        <Icon className="size-5 text-muted-foreground" />
      )}
    </div>
  );
}
