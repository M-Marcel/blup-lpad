import type { Metadata } from "next";
import { DM_Sans, DM_Mono, Playfair_Display } from "next/font/google";
import { AppProvider } from "@/providers/AppProvider";
import { ErrorBoundary } from "@/components/shared/ErrorBoundary";
import { ShellLayout } from "@/components/layout/ShellLayout";
import "./globals.css";

const dmSans = DM_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  display: "swap",
});

const dmMono = DM_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
});

const playfair = Playfair_Display({
  variable: "--font-serif",
  subsets: ["latin"],
  weight: ["500", "700"],
  style: ["normal", "italic"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "BlessUP Launchpad | Genesis Founder NFT & ACTX Presale",
  description:
    "Join the BlessUP Network as a Genesis Founder. Purchase your Founder NFT, complete the Sprint, and access the ACTX token presale at founder pricing.",
  keywords: ["BlessUP", "ACTX", "NFT", "presale", "genesis", "founder", "Base", "Web3"],
  openGraph: {
    title: "BlessUP Launchpad",
    description: "Genesis Founder NFT & ACTX Token Presale on Base.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${dmSans.variable} ${dmMono.variable} ${playfair.variable} h-full`}
      suppressHydrationWarning
    >
      <body className="min-h-full antialiased">
        <AppProvider>
          <ErrorBoundary>
            <div className="relative flex min-h-screen flex-col">
              <ShellLayout>{children}</ShellLayout>
            </div>
          </ErrorBoundary>
        </AppProvider>
      </body>
    </html>
  );
}
