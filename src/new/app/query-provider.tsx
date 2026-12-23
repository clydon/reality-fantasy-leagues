"use client";

import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// One QueryClient per browser session, created in useState (not module scope) so a value isn't
// accidentally shared across requests during SSR -- the standard Next.js App Router pattern.
// Every screen's reads go through it (src/new/data.ts), and what a phone keeps of them between visits (src/new/kept-reads.tsx).
export function QueryProvider({ children }: { children: React.ReactNode }) {
  const [client] = useState(() => new QueryClient());
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
