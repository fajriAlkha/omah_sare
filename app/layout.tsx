import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Omah Sare Hotel | Nyaman Seperti di Rumah",
  description: "Temukan pengalaman menginap yang lebih nyaman di Omah Sare Hotel. Jelajahi tipe kamar dan lakukan reservasi secara online.",
  icons: { icon: "/favicon.svg" },
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <html lang="id"><body>{children}</body></html>;
}
