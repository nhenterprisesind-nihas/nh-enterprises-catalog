import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/businessProfile";
import { getProducts } from "@/lib/products";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages: MetadataRoute.Sitemap = [
    { url: SITE_URL, priority: 1.0 },
    { url: `${SITE_URL}/about`, priority: 0.5 },
    { url: `${SITE_URL}/contact`, priority: 0.5 },
    { url: `${SITE_URL}/shipping-returns`, priority: 0.5 },
    { url: `${SITE_URL}/privacy`, priority: 0.5 },
    { url: `${SITE_URL}/terms`, priority: 0.5 },
    { url: `${SITE_URL}/testimonials`, priority: 0.5 },
  ];

  try {
    const products = await getProducts(3600);
    return [
      ...pages,
      ...products.map((product) => ({
        url: `${SITE_URL}/product/${encodeURIComponent(product.id)}`,
        priority: 0.7,
      })),
    ];
  } catch {
    return pages;
  }
}
