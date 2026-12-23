import type { Metadata } from "next";
import { resetLink } from "@/lib/server/new-password";
import { resetBy } from "@/lib/server/way-in";
import { NewPassword } from "@/new/welcome/password";

// (No referrer: the address is the way into an account while its link's good.)
export const metadata: Metadata = { title: "New password", referrer: "no-referrer", robots: { index: false } };

/** Where an emailed link lands (auth.ts sendResetPassword): whether it's still good is known before anything's typed. */
export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const { token } = await searchParams;
  const t = typeof token === "string" ? token : null;
  return <NewPassword token={t} link={await resetLink(t)} reset={resetBy()} />;
}
