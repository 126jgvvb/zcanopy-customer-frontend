import type { Metadata } from "next";
import RefundPolicyContent from "./refund-policy-content";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Refund Policy",
  description:
    "How the default countdown automatically returns every booking fee to the customer's mobile money number without contacting support.",
  path: "/refund-policy",
});

export default function Page() {
  return <RefundPolicyContent />;
}
