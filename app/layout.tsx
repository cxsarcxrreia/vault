import { Suspense } from "react";
import type { Metadata } from "next";
import { AppToaster } from "@/components/shared/toaster";
import "./globals.css";

export const metadata: Metadata = {
  title: "Creative Agency Client Portal",
  description: "Minimal client portal MVP for creative agency operations."
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        {children}
        <Suspense fallback={null}>
          <AppToaster />
        </Suspense>
      </body>
    </html>
  );
}
