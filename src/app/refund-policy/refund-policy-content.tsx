"use client";

import Link from "next/link";
import Footer from "@/components/Footer";
import { COLORS } from "@/lib/theme";
import { SUPPORT_EMAIL } from "@/lib/navigation";

interface Section {
  id: string;
  title: string;
  body: string[];
}

const SECTIONS: Section[] = [
  {
    id: "overview",
    title: "1. Overview",
    body: [
      "ZCanopy is committed to protecting clients who book or reserve a property through the Platform. This Refund Policy explains the limited circumstances in which funds paid through ZCanopy may be refunded.",
      "By making a payment on the Platform, you acknowledge and agree to the terms set out on this page.",
    ],
  },
  {
    id: "eligibility",
    title: "2. When You Qualify for a Refund",
    body: [
      "Your booking fee (inspection fee) can be returned when you reach the property you booked — that is, you go to the property on the ground — and one of the following applies:",
      "Price mismatch: the actual price of the property on the ground is different from the price that was shown to you on the Platform at the time you made your payment.",
      "Property already taken: you find that the property has already been taken (for example, it has already been booked, sold, rented out, or otherwise committed to another person), and it is therefore not available to you despite your payment.",
      "Fraud by the receiver: the broker, landlord, or person receiving the booking fee misrepresents the listing, asks you to pay outside ZCanopy, or otherwise acts fraudulently.",
      "Property not as shown: the property is materially different from the listing, unsafe, unavailable for inspection, or you are not satisfied with it when you arrive. Report this at the viewing so ZCanopy can verify it.",
    ],
  },
  {
    id: "not-eligible",
    title: "3. When Refunds Do Not Apply",
    body: [
      "Outside of the situations described in Section 2, refunds are not offered. In particular, no refund will be issued if you did not reach the property on the ground, or if you simply change your mind after the property was shown as described and is still available to you.",
      "Choosing not to visit, no longer needing the property, or failing to report a problem at the viewing does not by itself qualify you for a refund.",
    ],
  },
  {
    id: "how-to-request",
    title: "4. How to Request a Refund",
    body: [
      "To request a refund, contact ZCanopy support as soon as possible after reaching the property, and in any case within the period stated by our support team.",
      "Include your full name, the property booked, your payment reference or transaction details, the date you visited the property, and say whether the issue was fraud by the receiver or that the property was not as shown and you were not satisfied with it.",
      "Where available, attach supporting evidence — such as a photo or short video of the property, the price displayed on the ground, confirmation that the property is already taken, or messages showing a request to pay outside ZCanopy.",
    ],
  },
  {
    id: "processing",
    title: "5. How Refunds Are Processed",
    body: [
      "Once your report is received, ZCanopy verifies the information and may contact you or the broker. When fraud by the receiver is confirmed, or the property is confirmed not to be as shown and you are not satisfied with it, the system automatically returns your booking fee without waiting for the receiver to approve the release.",
      "Returned funds go back through the same payment channel you used where possible, such as the mobile money number or account used to pay. Processing times may vary depending on the payment provider.",
      "ZCanopy reserves the right to decline any request that does not meet the conditions in Section 2 or that is found to be fraudulent, inaccurate, or incomplete.",
    ],
  },
  {
    id: "contact",
    title: "6. Contact Us",
    body: [
      `For questions about this Refund Policy or to submit a refund request, contact us at ${SUPPORT_EMAIL} or +256741882818, Kampala, Uganda.`,
    ],
  },
];

export default function RefundPolicyPage() {
  return (
    <main className="min-h-screen bg-[var(--background)]">
      <section className="mx-auto max-w-3xl px-6 py-12">
        <h1 className="text-4xl">
          Refund Policy
        </h1>
        <p className="mt-3 text-sm text-gray-500">
          Last updated: {new Date().toLocaleDateString("en-UG", { year: "numeric", month: "long", day: "numeric" })}
        </p>

        <div className="mt-10 space-y-10">
          {SECTIONS.map((section) => (
            <div key={section.id} id={section.id} className="scroll-mt-24">
              <h2 className="text-xl">
                {section.title}
              </h2>
              <div className="mt-3 space-y-3 text-sm leading-relaxed text-gray-600">
                {section.body.map((paragraph, i) => (
                  <p key={i}>{paragraph}</p>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div
          className="mt-12 rounded-2xl p-6"
          style={{ border: `1px solid ${COLORS.accentGold}`, backgroundColor: `${COLORS.accentGold}1A` }}
        >
          <p className="text-sm text-gray-700">
            In short: your booking fee can be returned when you reach the property and the price
            differs, the property is already taken, the receiver commits fraud, or the property is not
            as shown and you are not satisfied. Confirmed cases are returned automatically by the
            system to the payment method you used.
          </p>
          <Link
            href="/help"
            className="btn-primary mt-5 px-6 py-3 text-sm"
          >
            Get Help with a Booking
          </Link>
        </div>
      </section>

      <Footer />
    </main>
  );
}
