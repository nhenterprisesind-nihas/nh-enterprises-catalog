import type { Metadata } from "next";
import { SITE_URL } from "@/lib/businessProfile";
import { SITE_NAME } from "@/lib/site";

export function createPageMetadata(
  path: string,
  title: string,
  description: string
): Metadata {
  const fullTitle = `${title} | ${SITE_NAME}`;
  const url = new URL(path, SITE_URL).toString();

  return {
    title: fullTitle,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title: fullTitle,
      description,
      url,
    },
    twitter: {
      card: "summary",
      title: fullTitle,
      description,
    },
  };
}
