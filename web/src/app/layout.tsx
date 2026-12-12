import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import "@fontsource/jetbrains-mono/600.css";
import "@fontsource/instrument-serif/400.css";
import "@fontsource/instrument-serif/400-italic.css";
import { TooltipProvider } from "@/components/ui/tooltip";
import { BrandIntroProvider } from "@/components/brand/brand-intro";
import { LanguageProvider } from "@/lib/i18n";
import "./globals.css";

export const metadata: Metadata = {
  title: "ArthaCheck — Loan X-Ray",
  description: "Borrower-first loan audit and cashflow survival simulator.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Set the preference before first paint: explicit choice wins,
            otherwise follow the OS. No flash, no hydration mismatch. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem('arthacheck-theme');var s=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';document.documentElement.dataset.theme=t==='dark'?'dark':(t==='light'?'light':s)}catch(e){document.documentElement.dataset.theme='light'}`,
          }}
        />
      </head>
      <body className="min-h-dvh bg-canvas font-sans text-ink antialiased">
        <BrandIntroProvider>
          <LanguageProvider>
            <TooltipProvider delayDuration={200}>{children}</TooltipProvider>
          </LanguageProvider>
        </BrandIntroProvider>
      </body>
    </html>
  );
}
