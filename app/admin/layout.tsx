import Link from "next/link";
import type { ReactNode } from "react";
import { headers } from "next/headers";
import type { Metadata } from "next";
import LogoutButton from "@/components/LogoutButton";
import AdminWholesaleBadge from "@/components/AdminWholesaleBadge";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const headersList = await headers();
  const authorizationError = await requireAdmin();
  if (authorizationError) {
    redirect("/login");
  }

  const pathname =
    headersList.get("x-next-pathname") ||
    headersList.get("next-url") ||
    "";

  const isDashboard = pathname === "/admin";
  const isOrders = pathname.startsWith("/admin/orders");
  const isTestimonials = pathname.startsWith("/admin/testimonials");
  const isReports = pathname.startsWith("/admin/reports");
  const isWholesale = pathname.startsWith("/admin/wholesale");
  const isAppearance = pathname.startsWith("/admin/appearance");
  const isSystem = pathname.startsWith("/admin/system");
  const isInvoice = pathname.includes("/invoice");

  if (isInvoice) {
    return (
      <main className="admin-theme min-h-screen bg-white p-8">
        {children}
      </main>
    );
  }

  return (
    <div className="admin-theme min-h-screen bg-slate-100 flex flex-col md:flex-row">
      {/* Sidebar */}
      <aside className="w-full bg-slate-900 text-white flex flex-col md:w-64 md:shrink-0">
        <div className="p-6 border-b border-slate-700">
          <h1 className="text-xl font-bold">
            NH ENTERPRISES
          </h1>

          <p className="text-xs text-slate-400 mt-1">
            Order Management System
          </p>
        </div>

        <nav className="flex-1 p-4 space-y-2">
          <Link
            href="/admin"
            className={`block rounded-lg px-4 py-3 transition ${
              isDashboard
                ? "bg-brand text-on-brand"
                : "hover:bg-slate-800"
            }`}
          >
            📊 Dashboard
          </Link>

          <Link
            href="/admin/orders"
            className={`block rounded-lg px-4 py-3 transition ${
              isOrders
                ? "bg-brand text-on-brand"
                : "hover:bg-slate-800"
            }`}
          >
            📦 Orders
          </Link>

          <Link
            href="/admin/wholesale"
            className={`flex items-center justify-between rounded-lg px-4 py-3 transition ${
              isWholesale
                ? "bg-brand text-on-brand"
                : "hover:bg-slate-800"
            }`}
          >
            <span>🏷️ Wholesale</span>
            <AdminWholesaleBadge />
          </Link>

          <Link
            href="/admin/testimonials"
            className={`block rounded-lg px-4 py-3 transition ${
              isTestimonials
                ? "bg-brand text-on-brand"
                : "hover:bg-slate-800"
            }`}
          >
            💬 Testimonials
          </Link>

          <Link
            href="/admin/reports"
            className={`block rounded-lg px-4 py-3 transition ${
              isReports
                ? "bg-brand text-on-brand"
                : "hover:bg-slate-800"
            }`}
          >
            📈 Reports
          </Link>

          <Link
            href="/admin/appearance"
            className={`block rounded-lg px-4 py-3 transition ${
              isAppearance
                ? "bg-brand text-on-brand"
                : "hover:bg-slate-800"
            }`}
          >
            🎨 Appearance
          </Link>

          <Link
            href="/admin/system"
            className={`block rounded-lg px-4 py-3 transition ${
              isSystem
                ? "bg-brand text-on-brand"
                : "hover:bg-slate-800"
            }`}
          >
            System check
          </Link>
        </nav>

        <div className="border-t border-slate-700 p-4 space-y-4">
          <LogoutButton />

          <div className="text-xs text-slate-400">
            NH OMS v1.0
          </div>
        </div>
      </aside>

      {/* Content */}
      <main className="min-w-0 flex-1 p-4 md:p-8 overflow-auto">
        {children}
      </main>
    </div>
  );
}
