import type { Metadata } from "next";
import { YouScreen } from "@/new/settings/you";

export const metadata: Metadata = { title: "You" };

export default function SettingsPage() {
  return <YouScreen />;
}
