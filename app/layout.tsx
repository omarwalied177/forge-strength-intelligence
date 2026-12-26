import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FORGE AI",
  description: "Strength intelligence: training history, analytics and coaching from your own data.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
