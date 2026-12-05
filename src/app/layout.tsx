import type { Metadata } from "next";
import { Orbitron, Oxanium } from "next/font/google";
import { Suspense } from "react";

import "./globals.css";

import AuthToast from "@/components/toast/AuthToast";
import ThemeProvider from "@/components/theme/ThemeProvider";
import ToasterClient from "@/components/toast/ToasterClient";

import { cn } from "@/lib/utils";

import { PROJECT_NAME } from "@/lib/constants";
import ConnectivityProvider from "@/components/ConnectivityProvider";
import GSAPPluginClient from "@/components/GSAPPluginClient";

const orbitron = Orbitron({
  variable: "--font-orbitron",
  subsets: ["latin"],
});

const oxanium = Oxanium({
  variable: "--font-oxanium",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: PROJECT_NAME,
  description: "AI second brain SAAS",
};

const RootLayout = ({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) => {
  //TODO: OPTIONAL
  // preloadEmbeddingModel().catch(console.error);

  return (
    <html
      lang="en"
      className={cn(
        "h-full",
        "antialiased",
        oxanium.variable,
        orbitron.variable,
      )}
      ml-update="aware"
      suppressHydrationWarning
    >
      <body className="w-screen min-h-screen overflow-x-hidden overflow-y-auto bg-background">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          {/* connectivity provider 
          enabled this in production 
          */}
          <ConnectivityProvider>{children}</ConnectivityProvider>
          {/* GSAP plugin loader */}
          <GSAPPluginClient />
          {/* making toaster client component for using useTheme() */}
          <ToasterClient />
          {/* explicitly created toast for auth related routes */}
          <Suspense fallback={null}>
            <AuthToast />
          </Suspense>
        </ThemeProvider>
      </body>
    </html>
  );
};

export default RootLayout;
