import type { Metadata, Viewport } from "next";
import { Geist_Mono, Manrope } from "next/font/google";
import { VercelObservability } from "@/components/analytics/vercel-observability";
import { HolidayBanner } from "@/components/marketing/holiday-banner";
import "./globals.css";

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

const siteDescription =
  "Logos and branding, digital graphics, vectorization, vinyl decals and lettering, app icons, and 3D printing from Whobrey Studios in Canton, MS, with a client portal for quotes, revisions, and secure file delivery.";

export const metadata: Metadata = {
  metadataBase: new URL("https://whobreystudios.com"),
  title: {
    default: "Whobrey Studios | Canton, MS",
    template: "%s · Whobrey Studios | Canton, MS",
  },
  description: siteDescription,
  applicationName: "Whobrey Studios",
  authors: [{ name: "Whobrey Studios" }],
  keywords: [
    "graphic design",
    "logos",
    "branding",
    "digital graphics",
    "vectorization",
    "vinyl decals",
    "vinyl lettering",
    "app icons",
    "3D printing",
  ],
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Whobrey Studios",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [{ url: "/favicon.svg", type: "image/svg+xml" }],
    apple: [{ url: "/brand/icon-192.png", sizes: "192x192" }],
  },
  alternates: {
    canonical: "/",
  },
  openGraph: {
    siteName: "Whobrey Studios",
    title: "Whobrey Studios | Canton, MS",
    description: siteDescription,
    url: "/",
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "Whobrey Studios | Canton, MS",
    description: siteDescription,
  },
};

export const viewport: Viewport = {
  themeColor: "#000000",
  colorScheme: "dark",
};

const organizationJsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "Whobrey Studios",
  url: "https://whobreystudios.com",
  logo: "https://whobreystudios.com/brand/logo-horizontal.png",
  description: siteDescription,
};

const localBusinessJsonLd = {
  "@context": "https://schema.org",
  "@type": "LocalBusiness",
  name: "Whobrey Studios",
  url: "https://whobreystudios.com",
  logo: "https://whobreystudios.com/brand/logo-horizontal.png",
  description: siteDescription,
  address: {
    "@type": "PostalAddress",
    addressLocality: "Canton",
    addressRegion: "MS",
    addressCountry: "US",
  },
};

function jsonLd(data: object) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${manrope.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="relative min-h-full flex flex-col">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd(organizationJsonLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd(localBusinessJsonLd) }}
        />
        <HolidayBanner />
        {children}
        <VercelObservability />
      </body>
    </html>
  );
}
