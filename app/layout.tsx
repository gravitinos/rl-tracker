import type { Metadata, Viewport } from "next";
import { Chakra_Petch, Geist, Geist_Mono } from "next/font/google";
import { MotionRoot } from "@/components/motion";
import { DemoBanner } from "@/components/shell/demo-banner";
import { SiteFooter } from "@/components/shell/site-footer";
import { SiteHeader } from "@/components/shell/site-header";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { getMode } from "@/lib/server/service";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const display = Chakra_Petch({
  variable: "--font-display-face",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

export const metadata: Metadata = {
  title: { default: "RL Squad", template: "%s · RL Squad" },
  description:
    "Rocket League squad tracker: ranks, form, head-to-heads and match breakdowns for you and your friends, built from ballchasing.com replays.",
  applicationName: "RL Squad",
};

export const viewport: Viewport = {
  themeColor: "#070a12",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const mode = getMode();
  return (
    <html lang="en" className={`dark ${geistSans.variable} ${geistMono.variable} ${display.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <MotionRoot>
          <TooltipProvider delay={150}>
            {mode === "demo" && <DemoBanner />}
            <SiteHeader mode={mode} />
            <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 sm:px-6 sm:pt-10">{children}</main>
            <SiteFooter />
            <Toaster position="bottom-right" richColors={false} closeButton />
          </TooltipProvider>
        </MotionRoot>
      </body>
    </html>
  );
}
