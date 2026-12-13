import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { QuickLinks } from "@/components/quick-links";
import { SearchBar } from "@/components/search-bar";
import { SideMenu } from "@/components/side-menu";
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
  title: "India Trip Planner",
  description: "Your personal assistant to plan visits in Bharat",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="bg-paper min-h-full flex flex-col md:flex-row">
        <SideMenu />
        <div className="flex min-w-0 flex-1 flex-col">
          <SearchBar />
          <QuickLinks />
          {children}
        </div>
      </body>
    </html>
  );
}
