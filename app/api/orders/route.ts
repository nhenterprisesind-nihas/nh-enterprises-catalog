import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { normalizeStatus, ORDER_STATUS } from "@/lib/order-status";
import { sendOrderAlert } from "@/lib/orderAlert";
import { getProducts } from "@/lib/products";
import { normalizeIndianMobileNumber } from "@/lib/indian-mobile";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { createClient } from "@/lib/supabase-server";
import { requireUser } from "@/lib/auth/requireUser";
import { getWholesalePrices } from "@/lib/wholesale-prices";
import { getWholesaleStatus, WHOLESALE_RULES } from "@/lib/wholesale";
import { ORDER_DETAIL_COLUMNS } from "@/lib/order-columns";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

export async function GET() {
  const authorizationError = await requireAdmin();
  if (authorizationError) {
    return authorizationError;
  }

  try {
    const { data, error } = await supabaseAdmin
      .from("orders")
      .select(ORDER_DETAIL_COLUMNS)
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      data?.map((order) => ({
        order_no: order.order_no,
        customer_name: order.customer_name,
        phone: order.phone,
        grand_total: order.grand_total,
        status: normalizeStatus(order.status),
        created_at: order.created_at,
        confirmation_opened_at: order.confirmation_opened_at,
        price_type: order.price_type,
      })),
      { headers: NO_STORE_HEADERS }
    );

  } catch (err) {

    console.error(err);

    return NextResponse.json(
      {
        error: "Unable to load orders.",
      },
      {
        status: 500,
        headers: NO_STORE_HEADERS,
      }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      return NextResponse.json(
        { error: "Invalid order request." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const {
      orderNo,
      customerName,
      phone: rawPhone,
      address,
      pincode,
      shipping: requestedShipping,
      items,
    } = body as Record<string, unknown>;
    const requestedPriceMode = (body as Record<string, unknown>).priceMode;
    const priceMode =
      requestedPriceMode === undefined ? "retail" : requestedPriceMode;
    if (priceMode !== "retail" && priceMode !== "wholesale") {
      return NextResponse.json(
        { error: "priceMode must be retail or wholesale." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    let userId: string | null = null;
    if (priceMode === "wholesale") {
      const user = await requireUser();
      if (user instanceof NextResponse) return user;
      userId = user.id;
      const wholesaleStatus = await getWholesaleStatus(user.id);
      if (!wholesaleStatus.eligible) {
        return NextResponse.json(
          { error: "Active wholesale membership is required." },
          { status: 403, headers: NO_STORE_HEADERS }
        );
      }
    } else {
      try {
        const supabase = await createClient();
        const {
          data: { user },
          error,
        } = await supabase.auth.getUser();
        if (!error) userId = user?.id ?? null;
      } catch {
        userId = null;
      }
    }

    const phone = normalizeIndianMobileNumber(rawPhone);
    if (!phone) {
      return NextResponse.json(
        {
          error:
            "Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.",
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    if (
      typeof orderNo !== "string" ||
      typeof customerName !== "string" ||
      typeof address !== "string" ||
      typeof pincode !== "string" ||
      !Array.isArray(items) ||
      items.length === 0
    ) {
      return NextResponse.json(
        { error: "Order details are incomplete." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const shipping =
      typeof requestedShipping === "number" &&
      Number.isFinite(requestedShipping) &&
      requestedShipping >= 0
        ? requestedShipping
        : 0;

    const products = await getProducts();
    const productsByName = new Map(
      products.map((product) => [product.name.trim().toLowerCase(), product])
    );
    let wholesalePrices: Record<string, number> = {};
    if (priceMode === "wholesale") {
      const wholesaleResult = await getWholesalePrices();
      if (!wholesaleResult.ok) {
        return NextResponse.json(
          {
            error:
              "Wholesale prices are temporarily unavailable. Please try again or switch to retail.",
          },
          { status: 503, headers: NO_STORE_HEADERS }
        );
      }
      wholesalePrices = wholesaleResult.prices;
    }

    const orderItems: {
      order_no: string;
      product_name: string;
      quantity: number;
      price: number;
      amount: number;
      product_id: string | null;
      category: string | null;
    }[] = [];

    for (const rawItem of items) {
      if (
        typeof rawItem !== "object" ||
        rawItem === null ||
        Array.isArray(rawItem)
      ) {
        return NextResponse.json(
          { error: "Order contains an invalid item." },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }

      const item = rawItem as Record<string, unknown>;
      const name = typeof item.name === "string" ? item.name.trim() : "";
      const quantity = item.quantity;
      if (
        !name ||
        typeof quantity !== "number" ||
        !Number.isSafeInteger(quantity) ||
        quantity < 1
      ) {
        return NextResponse.json(
          { error: "Order contains an invalid product or quantity." },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }

      const product = productsByName.get(name.toLowerCase());
      if (!product) {
        return NextResponse.json(
          { error: `Product "${name}" is no longer available.` },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      const retailPrice = product.retail_price;
      const unitPrice =
        priceMode === "wholesale"
          ? wholesalePrices[product.id] ?? retailPrice
          : retailPrice;
      if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
        return NextResponse.json(
          { error: `Price is unavailable for "${product.name}".` },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }

      orderItems.push({
        order_no: orderNo,
        product_name: name,
        quantity,
        price: unitPrice,
        amount: unitPrice * quantity,
        product_id: product.id,
        category: product.category.trim(),
      });
    }

    const subtotal = orderItems.reduce((sum, item) => sum + item.amount, 0);
    if (
      priceMode === "wholesale" &&
      subtotal < WHOLESALE_RULES.minOrderValue
    ) {
      return NextResponse.json(
        {
          error: `Wholesale goods subtotal must be at least ₹${WHOLESALE_RULES.minOrderValue.toLocaleString("en-IN")}.`,
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    const grandTotal = subtotal + shipping;

    const { error: orderError } = await supabaseAdmin
      .from("orders")
      .insert([
        {
          order_no: orderNo,
          customer_name: customerName,
          phone,
          address,
          pincode,
          user_id: userId,
          subtotal,
          shipping,
          grand_total: grandTotal,
          price_type: priceMode,
          status: ORDER_STATUS.PLACED,
        },
      ]);

    if (orderError) {
      console.error("Order insert failed.");
      return NextResponse.json(
        { error: orderError.message },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    const { error: itemError } = await supabaseAdmin
      .from("order_items")
      .insert(orderItems);

    if (itemError) {
      console.error("Order item insert failed.");
      return NextResponse.json(
        { error: itemError.message },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    let alertTimeout: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        sendOrderAlert({
          orderNo: String(orderNo),
          grandTotal,
          createdAt: new Date().toISOString(),
          customerName: String(customerName ?? ""),
          pincode: String(pincode ?? ""),
          priceType: priceMode,
          items: orderItems.map((item) => ({
            name: item.product_name,
            quantity: item.quantity,
          })),
        }),
        new Promise<void>((resolve) => {
          alertTimeout = setTimeout(resolve, 5000);
        }),
      ]);
    } catch {
      console.error("Order alert failed");
    } finally {
      if (alertTimeout) clearTimeout(alertTimeout);
    }

    return NextResponse.json({
      success: true,
      orderNo,
      accountOrder: userId !== null,
    }, { headers: NO_STORE_HEADERS });
  } catch (err) {
    console.error("Order request failed.");

    return NextResponse.json(
      {
        error: "Unable to place order.",
      },
      {
        status: 500,
        headers: NO_STORE_HEADERS,
      }
    );
  }
}
