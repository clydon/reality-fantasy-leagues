import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const metadata: Metadata = { title: "Stats" };

// A page of Castaways: one of the season's stats, a person, two side by side, or the table (docs/PLAN-every-stat.md, "Addresses"). The tabs'
// frame draws it from the address (src/new/screens/show-space.tsx, show/every/page.tsx), so a tap inside the tab waits for nothing; this
// says which addresses are one.
export default async function ShowCastPage({ params }: PageProps<"/show/[seasonId]/cast/[...page]">) {
  const { page } = await params;
  const known = page[0] === "table" ? page.length === 1 : page[0] === "stats" ? page.length === 2 : page[0] === "people" && (page.length === 2 || (page.length === 4 && page[2] === "with"));
  if (!known) notFound();
  return null;
}
