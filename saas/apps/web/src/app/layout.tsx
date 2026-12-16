import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ subsets: ["latin"], variable: "--font-geist-sans" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });

export const metadata: Metadata = {
  title: "Double Structure — Pilote & Journal Swing Forex",
  description: "Pilote de risque, pipeline d'opportunités MT5, alertes email Resend et journal de trading Double Structure.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body
        data-client-dashboard=""
        className="bg-[var(--background)] text-[var(--foreground)] antialiased font-sans"
      >
        {children}
      </body>
    </html>
  );
}
