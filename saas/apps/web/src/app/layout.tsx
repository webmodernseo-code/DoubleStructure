import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ subsets: ["latin"], variable: "--font-geist-sans" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });

export const metadata: Metadata = {
  title: "Double Structure — Terminal Swing Forex",
  description: "Pilote de risque, pipeline d'opportunités MT5, alertes email Resend et journal de trading Double Structure.",
  icons: {
    icon: "/icon.svg",
  },
};

const themeInitScript = `
(function(){
  try {
    var saved = localStorage.getItem('ds-theme');
    var theme = saved === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', theme);
  } catch (e) {
    document.documentElement.setAttribute('data-theme', 'dark');
  }
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" data-theme="dark" suppressHydrationWarning className={`${geistSans.variable} ${geistMono.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body
        data-client-dashboard=""
        className="bg-[var(--background)] text-[var(--foreground)] antialiased font-sans"
      >
        {children}
      </body>
    </html>
  );
}
