import "./new.css";
import { NewShell } from "@/new/shell";

// The app's pages (src/new/routes.ts lists them); the signed-in ones check the session in (in)/layout.tsx.

export default function NewDesignLayout({ children }: { children: React.ReactNode }) {
  return <NewShell>{children}</NewShell>;
}
