import type { Metadata } from "next";
import { NotHere } from "@/new/welcome/not-here";

export const metadata: Metadata = { title: "Nothing’s on here" };

/** A show, a game or a couch that isn't there. (An address that isn't one of ours at all: app/global-not-found.tsx.) */
export default function NotFound() {
  return <NotHere />;
}
