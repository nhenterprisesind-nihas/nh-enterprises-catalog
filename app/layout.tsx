import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import { CartProvider } from "@/context/CartContext";
import { WhatsAppProductProvider } from "@/context/WhatsAppProductContext";
import { createThemeBootstrapScript } from "@/lib/festivalThemes";
import { SITE_NAME } from "@/lib/site";
import BannerBar from "@/components/BannerBar";
import WhatsAppButton from "@/components/WhatsAppButton";
import { SITE_URL } from "@/lib/businessProfile";
import "./globals.css";

const homeTitle = `${SITE_NAME} | Jewellery, Hair Accessories, Stationery and Kids Toys, Home and Decor, Sarees, Bags and Combo Deals in Chennai`;
const homeDescription =
  "Shop jewellery, hair accessories, stationery and kids toys, home and decor, sarees, bags and combo deals with local delivery in Chennai and WhatsApp ordering.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: homeTitle,
  description: homeDescription,
  alternates: { canonical: "/" },
  ...(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
    ? {
        verification: {
          google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
        },
      }
    : {}),
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: homeTitle,
    description: homeDescription,
    url: SITE_URL,
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: SITE_NAME,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: homeTitle,
    description: homeDescription,
    images: ["/og-image.png"],
  },
};

const themeBootstrapScript = createThemeBootstrapScript(
  process.env.NEXT_PUBLIC_FORCE_THEME
);

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en-IN" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrapScript }} />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen font-sans antialiased bg-surface text-ink">
        <WhatsAppProductProvider>
          <CartProvider>
            <BannerBar />
            {children}
            <WhatsAppButton />
          </CartProvider>
        </WhatsAppProductProvider>
        <Analytics />
      </body>
    </html>
  );
}
