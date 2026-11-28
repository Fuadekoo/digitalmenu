"use client";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useSocket } from "@/components/socket-provider";
import { cn } from "@/lib/utils";

/** Shows whether the real-time connection is up. */
export function LiveIndicator({ className }: { className?: string }) {
  const { connected } = useSocket();
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
            connected ? "text-emerald-700 dark:text-emerald-300" : "text-muted-foreground",
            className
          )}
        >
          <span className="relative flex size-2">
            {connected && (
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-60" />
            )}
            <span
              className={cn(
                "relative inline-flex size-2 rounded-full",
                connected ? "bg-emerald-500" : "bg-muted-foreground/50"
              )}
            />
          </span>
          {connected ? "Live" : "Offline"}
        </span>
      </TooltipTrigger>
      <TooltipContent>
        {connected ? "Receiving real-time updates" : "Reconnecting… updates may be delayed"}
      </TooltipContent>
    </Tooltip>
  );
}
