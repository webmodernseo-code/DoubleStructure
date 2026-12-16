import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "Double Structure — Pilote & Journal Swing Forex",
  description: "Pilote de risque, pipeline d'opportunités MT5, alertes email Resend et journal de trading Double Structure.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={inter.variable}>
      <body className="bg-gray-50/50 text-gray-900 antialiased font-sans">
        {children}
      </body>
    </html>
  );
}
