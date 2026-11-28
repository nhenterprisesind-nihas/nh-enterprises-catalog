import type { Metadata } from "next";
import CatalogClient from "@/components/CatalogClient";
import JsonLd from "@/components/JsonLd";
import {
  BUSINESS_PROFILE,
  BUSINESS_SOCIAL_LINKS,
  SITE_URL,
} from "@/lib/businessProfile";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/site";
import { getProducts } from "@/lib/products";
import type { Product } from "@/context/CartContext";

export const revalidate = 300;

const homeTitle = `${SITE_NAME} | Jewellery, Hair Accessories, Stationery and Kids Toys, Home and Decor, Sarees, Bags and Combo Deals in Chennai`;
const homeDescription =
  "Shop jewellery, hair accessories, stationery and kids toys, home and decor, sarees, bags and combo deals with local delivery in Chennai and WhatsApp ordering.";

export const metadata: Metadata = {
  title: homeTitle,
  description: homeDescription,
  alternates: { canonical: "/" },
};

const logoUrl = new URL("/icon.png", SITE_URL).toString();

const homeStructuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      name: SITE_NAME,
      url: SITE_URL,
      logo: logoUrl,
      address: {
        "@type": "PostalAddress",
        streetAddress: "Mogappair West",
        addressLocality: "Chennai",
        postalCode: "600037",
        addressCountry: "IN",
      },
      telephone: BUSINESS_PROFILE.whatsappDisplay,
      openingHoursSpecification: {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: [
          "Monday",
          "Tuesday",
          "Wednesday",
          "Thursday",
          "Friday",
          "Saturday",
          "Sunday",
        ],
        opens: "10:00",
        closes: "18:00",
      },
      sameAs: BUSINESS_SOCIAL_LINKS,
      contactPoint: {
        "@type": "ContactPoint",
        contactType: "customer service",
        email: BUSINESS_PROFILE.email,
      },
    },
    {
      "@type": "WebSite",
      name: SITE_NAME,
      url: SITE_URL,
      description: SITE_TAGLINE,
    },
  ],
};

export default async function HomePage() {
  let products: Product[] = [];
  try {
    products = await getProducts();
  } catch {
    products = [];
  }

  return (
    <>
      <JsonLd data={homeStructuredData} />
      <CatalogClient initialProducts={products} />
    </>
  );
}
