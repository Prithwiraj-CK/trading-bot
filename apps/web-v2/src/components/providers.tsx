"use client";

import { ThemeProvider } from "next-themes";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { httpBatchLink } from "@trpc/client";
import { useState } from "react";
import { trpc } from "@/lib/trpc";
import superjson from "superjson";

// Get API URL - use relative path in browser so Next.js rewrites can proxy
function getApiUrl() {
  if (typeof window !== "undefined") {
    // In browser, use relative path so Next.js rewrites can proxy /trpc/* to API server
    return process.env.NEXT_PUBLIC_API_URL || "/trpc";
  }
  // Server-side: use environment variable or default to localhost:3001
  return process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());
  const [trpcClient] = useState(() =>
    trpc.createClient({
      links: [
        httpBatchLink({
          url: typeof window !== "undefined" ? "/trpc" : `${getApiUrl()}/trpc`,
          transformer: superjson,
          // Include cookies for auth
          fetch(url, options) {
            return fetch(url, {
              ...options,
              credentials: "include",
            });
          },
        }),
      ],
    })
  );

  return (
    <trpc.Provider client={trpcClient} queryClient={queryClient}>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          {children}
        </ThemeProvider>
      </QueryClientProvider>
    </trpc.Provider>
  );
}
