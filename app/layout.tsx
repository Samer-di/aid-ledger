import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import "@fortawesome/fontawesome-svg-core/styles.css";
import { config } from "@fortawesome/fontawesome-svg-core";
import "@fortawesome/fontawesome-svg-core/styles.css"; // NEW
import Navbar from "@/components/Navbar"; // NEW

config.autoAddCss = false;
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Akkarouna",
  description:
    "Akkarouna is a Lebanese non-profit association dedicated to education, well-being, economic empowerment, and humanitarian emergency response.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-white text-[#171717] font-[Arial,Helvetica,sans-serif] dark:bg-[#0a0a0a] dark:text-[#ededed]">
        <Navbar />
        {children}
      </body>
    </html>
  );
}
