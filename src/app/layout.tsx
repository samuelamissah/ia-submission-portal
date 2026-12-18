import type { Metadata } from "next";
import { Open_Sans } from "next/font/google";
import "./globals.css";

// UG Sakai's skin loads Open Sans 400/600/700 from Google Fonts
// (sakai.ug.edu.gh/library/skin/default-skin/tool.css). next/font self-hosts it.
const openSans = Open_Sans({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  variable: "--font-open-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "IA Submission Portal",
    template: "%s · IA Submission Portal",
  },
  description:
    "Individual Assignment submissions for Public International Law and International Trade Law.",
  robots: { index: false, follow: false },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={openSans.variable}>
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
