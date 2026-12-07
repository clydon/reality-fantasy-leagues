import { redirect } from "next/navigation";
import { paths } from "@/new/routes";

// A league's page opens on Schedule (This week retired into it, 2026-12-06).
export default async function LeaguePage({ params }: PageProps<"/league/[sport]/[code]">) {
  const { sport, code } = await params;
  redirect(paths.league(`${sport}/${code}`.toLowerCase()));
}
