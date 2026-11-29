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
      "ZCanopy is committed to protecting clients who pay a booking fee (inspection fee) through the Platform. Every booking fee payment starts a default countdown timer. When that timer reaches zero, the system automatically reverses the amount to the mobile money number you paid from.",
      "You do not need to contact ZCanopy, call the broker, or ask for permission to get this automatic reversal. The timer runs by default on every booking.",
    ],
  },
  {
    id: "eligibility",
    title: "2. When You Qualify for a Refund",
    body: [
      "The default countdown is your protection. It starts as soon as your booking fee payment is confirmed and runs without any action from you. Do not approve or release the funds if any of the following applies:",
      "Price mismatch: the actual price of the property on the ground is different from the price that was shown to you on the Platform at the time you made your payment.",
      "Property already taken: you find that the property has already been taken (for example, it has already been booked, sold, rented out, or otherwise committed to another person), and it is therefore not available to you despite your payment.",
      "Fraud by the receiver: the broker, landlord, or person receiving the booking fee misrepresents the listing, asks you to pay outside ZCanopy, or otherwise acts fraudulently.",
      "Property not as shown: the property is materially different from the listing, unsafe, unavailable for inspection, or you are not satisfied with it when you arrive. Simply leave the timer running — the system returns your fee automatically.",
    ],
  },
  {
    id: "not-eligible",
    title: "3. When Refunds Do Not Apply",
    body: [
      "The automatic reversal applies to money still held by the system when the countdown ends. If you approve and release the funds to the broker before the countdown expires, the money is no longer held and cannot be reversed automatically.",
      "Choosing not to visit, no longer needing the property, or being unhappy with the property does not stop the timer — as long as you do not approve the release, the fee still returns to your mobile money number when the timer ends.",
      "Payments made outside ZCanopy are not protected by this automatic reversal.",
    ],
  },
  {
    id: "how-to-request",
    title: "4. How the Automatic Refund Happens",
    body: [
      "No request is needed. The timer starts when your payment is confirmed. You can see it under My Bookings and, where allowed, change the countdown length before it ends.",
      "When the countdown reaches zero, the system sends the held amount back to the mobile money number used to pay and marks the booking as returned. The receiver does not need to approve the refund.",
      "You only need to contact ZCanopy if the timer has ended and the money has not come back, or if you want to report a separate issue such as fraud. The refund itself does not require contacting us.",
    ],
  },
  {
    id: "processing",
    title: "5. How Refunds Are Processed",
    body: [
      "At the end of the countdown, the system automatically initiates a reversal through the payment provider. Fraud by the receiver or a property that is not as shown does not delay that reversal; reporting it helps ZCanopy take action against the account, but you do not have to wait for the report to be resolved to get your money back.",
      "Returned funds go back to the mobile money number or account used to pay where possible. Processing times may vary depending on the payment provider.",
      "ZCanopy may decline a manual request outside the automatic timer where the booking was already approved and released, the payment was made outside the Platform, or the request is fraudulent, inaccurate, or incomplete.",
    ],
  },
  {
    id: "contact",
    title: "6. Contact Us",
    body: [
      `For questions about this Refund Policy, or to report that an automatic reversal did not complete, contact us at ${SUPPORT_EMAIL} or +256741882818, Kampala, Uganda.`,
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
            In short: every booking fee you pay through ZCanopy starts a default countdown. If you do
            not approve the release, the system automatically returns the full amount to the mobile
            money number you paid from — no need to contact ZCanopy. Only approve the release when
            you have visited the property and you are happy with it.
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
