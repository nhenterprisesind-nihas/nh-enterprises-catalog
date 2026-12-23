import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { supabaseAdmin } from "@/lib/supabase-admin";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate",
};

const EXPECTED_COLUMNS = {
  orders: [
    "order_no",
    "customer_name",
    "phone",
    "address",
    "pincode",
    "subtotal",
    "shipping",
    "grand_total",
    "status",
    "created_at",
    "updated_at",
    "admin_notes",
    "confirmation_opened_at",
    "review_requested_at",
    "customer_update",
    "user_id",
    "price_type",
  ],
  order_items: [
    "order_no",
    "product_name",
    "quantity",
    "price",
    "amount",
    "product_id",
    "category",
  ],
  wholesale_members: [
    "user_id",
    "status",
    "business_name",
    "gstin",
    "phone",
    "city",
    "note",
    "fee_amount",
    "fee_reference",
    "fee_paid_at",
    "valid_from",
    "valid_until",
    "approved_by",
    "approved_at",
    "admin_notes",
    "created_at",
    "updated_at",
  ],
  site_settings: ["key", "value", "updated_at", "updated_by"],
  theme_schedule: [
    "id",
    "theme",
    "start_date",
    "end_date",
    "greeting",
    "created_by",
    "created_at",
  ],
} as const;

const ENVIRONMENT_VARIABLES = [
  "NEXT_PUBLIC_SHEET_URL",
  "WHOLESALE_SHEET_URL",
  "TELEGRAM_BOT_TOKEN",
  "TELEGRAM_CHAT_ID",
] as const;

async function checkColumn(table: string, column: string) {
  try {
    const { error } = await supabaseAdmin.from(table).select(column).limit(1);
    return {
      selectable: !error,
      databaseResponded: !error || Boolean(error.code),
    };
  } catch {
    return { selectable: false, databaseResponded: false };
  }
}

export async function GET() {
  const authorizationError = await requireAdmin();
  if (authorizationError) return authorizationError;

  const tables: Record<
    string,
    { columns: { name: string; selectable: boolean }[] }
  > = {};
  let databaseReachable = false;

  for (const [table, columns] of Object.entries(EXPECTED_COLUMNS)) {
    const checks = await Promise.all(
      columns.map((column) => checkColumn(table, column))
    );
    databaseReachable ||= checks.some((check) => check.databaseResponded);
    tables[table] = {
      columns: columns.map((name, index) => ({
        name,
        selectable: checks[index].selectable,
      })),
    };
  }

  const environment: Record<string, boolean> = {};
  for (const name of ENVIRONMENT_VARIABLES) {
    environment[name] = Boolean(process.env[name]?.trim());
  }

  return NextResponse.json(
    { databaseReachable, tables, environment },
    { headers: NO_STORE_HEADERS }
  );
}
