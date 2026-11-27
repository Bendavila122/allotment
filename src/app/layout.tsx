import type { Metadata, Viewport } from "next";
import "@fontsource-variable/figtree";
import "@fontsource/fraunces/600.css";
import "@fontsource/fraunces/700.css";
import "./globals.css";


export const metadata: Metadata = {
  title: "Allotment: grow every idea",
  description: "A living garden for your ideas and businesses, with an AI co-founder in every plot.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0e2416" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB">
      <body className="antialiased">{children}</body>
    </html>
  );
}
