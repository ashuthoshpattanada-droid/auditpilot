import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Sidebar } from "../components/Sidebar";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "AuditPilot AI — Autonomous AP Audit & Reconciliation",
  description:
    "3-way AP reconciliation, optimistic-locked human review queue, vendor fraud graph, and immutable audit log.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased dark`}
    >
      <body className="min-h-screen bg-[#000000] text-[#FFFFFF] antialiased flex flex-col md:flex-row">
        <Sidebar />
        <main className="flex-1 min-w-0 min-h-screen overflow-y-auto bg-[#000000]">
          {children}
        </main>
      </body>
    </html>
  );
}
