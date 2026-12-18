import type { Metadata } from "next";
import { Geist_Mono, Poppins } from "next/font/google";
import "./globals.css";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-poppins",
});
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
    var theme = saved === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', theme);
  } catch (e) {
    document.documentElement.setAttribute('data-theme', 'light');
  }
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" data-theme="light" suppressHydrationWarning className={`${poppins.variable} ${geistMono.variable}`}>
      <head>
        <link rel="preconnect" href="https://s3.tradingview.com" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://www.tradingview.com" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://s3.tradingview.com" />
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
