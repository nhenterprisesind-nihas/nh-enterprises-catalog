import OrderDetailsClient from "./OrderDetailsClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function OrderDetailsPage({
  params,
}: {
  params: Promise<{ orderNo: string }>;
}) {
  const { orderNo } = await params;
  return <OrderDetailsClient key={orderNo} orderNo={orderNo} />;
}
