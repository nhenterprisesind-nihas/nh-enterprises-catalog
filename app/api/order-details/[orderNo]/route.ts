import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { normalizeStatus } from "@/lib/order-status";
import { requireAdmin } from "@/lib/auth/requireAdmin";
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ orderNo: string }> }
) {
  const authorizationError = await requireAdmin();
  if (authorizationError) {
    return authorizationError;
  }

  try {
    const {orderNo} = await params;

    // Get Order Header
    const { data: fetchedOrder, error: orderError } = await supabaseAdmin
      .from("orders")
      .select(
        "order_no,customer_name,phone,address,pincode,subtotal,shipping,grand_total,status,created_at,confirmation_opened_at,user_id,customer_update,courier,tracking_number,price_type"
      )
      .eq("order_no", orderNo)
      .maybeSingle();

    if (orderError) {
      console.error("Could not retrieve admin order details.", orderError);
      return NextResponse.json(
        { error: orderError.message },
        { status: 500 }
      );
    }
    if (!fetchedOrder) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }
    const order = {
      ...fetchedOrder,
      status: normalizeStatus(fetchedOrder.status),
    };

    // Get Order Items
    const { data: items, error: itemsError } = await supabaseAdmin
      .from("order_items")
      .select("product_name,quantity,price,amount")
      .eq("order_no", orderNo)
      .order("id", { ascending: true });

    if (itemsError) {
      console.error("Could not retrieve admin order items.", itemsError);
      return NextResponse.json(
        { error: itemsError.message },
        { status: 500 }
      );
    }

    return NextResponse.json(
  {
    order,
    items,
  },
  {
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate",
    },
  }
);
  } catch (error) {
    console.error(error);

    return NextResponse.json(
      {
        error: "Unable to fetch order details.",
      },
      {
        status: 500,
      }
    );
  }
}