import type { Metadata } from "next";
import Link from "next/link";
import Footer from "@/components/Footer";
import { ThemeGreeting } from "@/components/ThemeDecorations";
import TestimonialsList from "@/components/TestimonialsList";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: `Testimonials | ${SITE_NAME}`,
  description: `Customer feedback for products from ${SITE_NAME}.`,
  alternates: { canonical: "/testimonials" },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: `Testimonials | ${SITE_NAME}`,
    description: `Customer feedback for products from ${SITE_NAME}.`,
    url: "/testimonials",
  },
};

export default function TestimonialsPage() {
  return (
    <div className="min-h-screen bg-surface">
      <header className="border-b border-gray-200 bg-brand-dark shadow-sm">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <Link href="/" className="text-lg font-bold tracking-tight text-brand-soft sm:text-xl">
            NH Enterprises
          </Link>
          <Link
            href="/"
            className="rounded-lg border border-brand px-3 py-2 text-sm font-medium text-brand-soft transition-colors hover:bg-brand hover:text-on-brand"
          >
            Browse products
          </Link>
        </div>
      </header>

      <ThemeGreeting />
      <main className="mx-auto max-w-5xl px-4 py-12 sm:py-16">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand-dark">
            Testimonials
          </p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">
            Feedback from our shoppers
          </h1>
          <p className="mt-4 text-gray-600">
            We value every customer experience and will share verified feedback here.
          </p>
        </div>
        <TestimonialsList />
      </main>

      <Footer />
    </div>
  );
}
