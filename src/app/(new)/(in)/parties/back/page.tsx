import type { Metadata } from "next";
import { isPartys } from "@/lib/letters";
import { BackToIt } from "@/new/party/back";

export const metadata: Metadata = { title: "Back to the party" };

// "I have an account", tapped on a party's last page, comes here once they're in, on its way back to it (new/party/back.tsx). ?room= the party's letters.
export default async function PartyBack({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { room } = await searchParams;
  return <BackToIt room={typeof room === "string" && isPartys(room) ? room : null} />;
}
