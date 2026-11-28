"use client";

import { useState, type ReactNode } from "react";
import { QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ApiClientError } from "@/lib/api-client";

const ADMIN_PATH = /^\/[a-z]{2}\/(dashboard|category|products|tables|waiters|orders|settings)(\/|$)/;

export default function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        // An expired/invalid JWT on an admin page: send the user back to sign in.
        queryCache: new QueryCache({
          onError: (error) => {
            if (
              error instanceof ApiClientError &&
              error.status === 401 &&
              ADMIN_PATH.test(window.location.pathname)
            ) {
              const callbackUrl = encodeURIComponent(window.location.pathname);
              window.location.href = `/${window.location.pathname.split("/")[1] || "en"}/signin?callbackUrl=${callbackUrl}`;
            }
          },
        }),
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            refetchOnWindowFocus: false,
            retry: (count, error) =>
              !(error instanceof ApiClientError && error.status < 500) && count < 2,
          },
        },
      })
  );

  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} disableTransitionOnChange>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider delayDuration={200}>
          {children}
          <Toaster richColors position="top-center" closeButton />
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
