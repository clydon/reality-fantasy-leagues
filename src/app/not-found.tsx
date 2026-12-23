import type { Metadata } from "next";
import { NotHere } from "@/new/welcome/not-here";
import "./(new)/new.css";

export const metadata: Metadata = { title: "Nothing’s on here" };

/** Any address that isn't one of ours, answered 404. (A show, a game or a couch that isn't there: app/(new)/not-found.tsx.) */
export default function NotFound() {
  return <NotHere />;
}
