import type { Metadata } from "next";
import WholesaleAccessClient from "@/components/WholesaleAccessClient";
import {
  WHOLESALE_REFUND_WORDING,
  WHOLESALE_RULES,
} from "@/lib/wholesale-rules";

export const metadata: Metadata = {
  title: "Wholesale Access | NH Enterprises",
  description: "Request invite-only wholesale access from NH Enterprises.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function WholesalePage() {
  return (
    <WholesaleAccessClient
      rules={WHOLESALE_RULES}
      refundWording={WHOLESALE_REFUND_WORDING}
    />
  );
}
