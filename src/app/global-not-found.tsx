import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import "./globals.css";
import "./(new)/new.css";
import { NotHere } from "@/new/welcome/not-here";

// Any address that isn't one of ours, answered 404 (next.config.ts globalNotFound): a page by itself, with no layout round it. The layout's own
// answer went through AuthGate, which put anything the new design doesn't know in the old one's frame.
const archivo = Archivo({ variable: "--font-archivo", subsets: ["latin"], axes: ["wdth"], style: ["normal", "italic"] });

export const metadata: Metadata = { title: "Nothing’s on here · Game Your Show" };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#0b0e15" };

export default function GlobalNotFound() {
  return (
    <html lang="en" className={`${archivo.variable} dark h-full antialiased`}>
      <body className="min-h-full bg-background text-foreground">
        <NotHere />
      </body>
    </html>
  );
}
