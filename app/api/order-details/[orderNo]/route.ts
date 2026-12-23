import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { normalizeStatus } from "@/lib/order-status";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { ORDER_DETAIL_COLUMNS } from "@/lib/order-columns";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate",
};

function noStoreJson(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: NO_STORE_HEADERS });
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ orderNo: string }> }
) {
  const authorizationError = await requireAdmin();
  if (authorizationError) {
    return authorizationError;
  }

  try {
    const { orderNo } = await params;

    const { data: fetchedOrder, error: orderError } = await supabaseAdmin
      .from("orders")
      .select(ORDER_DETAIL_COLUMNS)
      .eq("order_no", orderNo)
      .maybeSingle();

    if (orderError) {
      console.error(
        `Admin order detail query failed [${orderError.code}]: ${orderError.message}`
      );
      return noStoreJson(
        { error: "Couldn't load this order.", code: orderError.code },
        500
      );
    }
    if (!fetchedOrder) {
      return noStoreJson({ error: "Order not found." }, 404);
    }

    const order = {
      ...fetchedOrder,
      status: normalizeStatus(fetchedOrder.status),
    };

    const { data: items, error: itemsError } = await supabaseAdmin
      .from("order_items")
      .select("product_name,quantity,price,amount")
      .eq("order_no", orderNo)
      .order("product_name", { ascending: true });

    if (itemsError) {
      console.error(
        `Admin order items query failed [${itemsError.code}]: ${itemsError.message}`
      );
      return noStoreJson(
        { error: "Couldn't load this order.", code: itemsError.code },
        500
      );
    }

    return noStoreJson({ order, items });
  } catch {
    console.error("Admin order detail request failed.");
    return noStoreJson({ error: "Couldn't load this order." }, 500);
  }
}