import type { Metadata } from "next";
import RefundPolicyContent from "./refund-policy-content";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Refund Policy",
  description:
    "How booking fees are held in escrow and automatically returned when fraud by the receiver is confirmed or the property is not as shown.",
  path: "/refund-policy",
});

export default function Page() {
  return <RefundPolicyContent />;
}
