import type { Metadata } from "next";
import { Suspense } from "react";
import { PartiesPage } from "@/new/party/page";

export const metadata: Metadata = { title: "Your parties" };

// The nights you've watched along at gameyourshow.com/play, kept (docs/PLAN-guests.md, "A night kept"). ?page=night&night=<id>: one of them, open.
export default function Parties() {
  return (
    <Suspense fallback={null}>
      <PartiesPage />
    </Suspense>
  );
}
