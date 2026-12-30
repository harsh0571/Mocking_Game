import type { Metadata } from "next";
import {
  Bricolage_Grotesque,
  JetBrains_Mono,
  Plus_Jakarta_Sans,
} from "next/font/google";
import "./globals.css";

const bricolageGrotesque = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-bricolage",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-jetbrains-mono",
});

const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.NEXT_PUBLIC_APP_URL ||
  "http://localhost:3000"
).replace(/\/+$/, "");

const ogImage = "/assets/voice-note-cooked-in-the-group-chat/scene-1.webp";
const shareTitle = "AUTOPSY — Eight seconds to decide. Zero mercy afterward.";
const shareDescription =
  "A brutal daily dark-comedy roast game. Eight seconds to panic, sabotaged choices, voiced narrator roasts, and a shareable Psychological Autopsy card.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: shareTitle,
  description: shareDescription,
  openGraph: {
    type: "website",
    url: siteUrl,
    siteName: "AUTOPSY",
    title: shareTitle,
    description: shareDescription,
    images: [
      {
        url: ogImage,
        width: 1280,
        height: 768,
        alt: "AUTOPSY — Daily Roast Story Game",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: shareTitle,
    description: shareDescription,
    images: [ogImage],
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
      className={`${plusJakartaSans.variable} ${bricolageGrotesque.variable} ${jetbrainsMono.variable}`}
    >
      <body className="nb-canvas min-h-screen overflow-x-clip text-[#111111] antialiased selection:bg-[#FFD93D] selection:text-[#111111]">
        {children}
      </body>
    </html>
  );
}
