'use client';

import { useState } from 'react';
import Link from 'next/link';
import useSWR from 'swr';
import { webApi } from '@/lib/api';
import { BROKER_HANDOFF_URL, BROKER_LOGIN_URL } from '@/lib/navigation';

interface CustomerBrokerUpgradeContentProps {
  token?: string;
}

interface CustomerProfile {
  email?: string;
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
  name?: string;
  username?: string;
}

interface UpgradeResult {
  success: boolean;
  message?: string;
  alreadyUpgraded?: boolean;
  brokerCode?: string;
  broker?: { brokerCode?: string; isVerified?: boolean; subscriptionTier?: string; customerId?: string };
  accessToken?: string;
  token?: string;
  handoffToken?: string;
}

async function fetchProfile(key: [string, string]) {
  return webApi.customer.getProfile(key[1]);
}

function readProfile(data: unknown): CustomerProfile | null {
  if (!data || typeof data !== 'object') return null;
  const raw = data as { customer?: CustomerProfile } & CustomerProfile;
  return raw.customer ?? raw;
}

export default function CustomerBrokerUpgradeContent({ token }: CustomerBrokerUpgradeContentProps) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<UpgradeResult | null>(null);

  const { data } = useSWR(token ? ['customer-upgrade-profile', token] : null, fetchProfile, {
    revalidateOnFocus: false,
    dedupingInterval: 5000,
  });

  const profile = readProfile(data);
  const fullName = [profile?.firstName, profile?.lastName].filter(Boolean).join(' ').trim() ||
    profile?.name || profile?.username || '';
  // Remount the form once the profile arrives so its default values are seeded
  // from the customer's real details without overwriting anything they type.
  const formKey = [fullName, profile?.email, profile?.phoneNumber].join('|');

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!token) return;
    setError('');
    setSubmitting(true);

    const fields = new FormData(e.currentTarget);
    const value = (name: string) => String(fields.get(name) ?? '').trim();

    try {
      const response = await webApi.customer.brokerUpgrade(token, {
        fullName: value('fullName'),
        email: value('email'),
        phoneNumber: value('phoneNumber'),
        brokerBrandName: value('brokerBrandName') || undefined,
      });

      if (!response.success) {
        throw new Error(response.message || 'We could not create your broker account.');
      }

      if (typeof window !== 'undefined') {
        if (response.brokerCode) {
          localStorage.setItem('zcanopy_broker_code', response.brokerCode);
        }
        if (response.accessToken) {
          localStorage.setItem('zcanopy_broker_token', response.accessToken);
        }
        if (response.handoffToken) {
          localStorage.setItem('zcanopy_broker_handoff_token', response.handoffToken);
        }
        localStorage.setItem('zcanopy_broker_upgraded', 'true');
      }
      setResult(response);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'We could not create your broker account.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!token) {
    return (
      <div className="min-h-[500px]">
        <h2 className="text-2xl font-bold" style={{ color: 'var(--zcanopy-card-brown)' }}>
          Become a Broker
        </h2>
        <p className="mt-4 text-sm" style={{ color: 'var(--zcanopy-muted)' }}>
          Please sign in to your customer account first.
        </p>
      </div>
    );
  }

  if (result) {
    const code = result.brokerCode || result.broker?.brokerCode || '';
    const handoffToken = result.handoffToken ||
      (typeof window !== 'undefined'
        ? window.localStorage.getItem('zcanopy_broker_handoff_token')
        : null);
    const brokerDashboardUrl = handoffToken
      ? `${BROKER_HANDOFF_URL}#handoff=${encodeURIComponent(handoffToken)}`
      : BROKER_LOGIN_URL;
    return (
      <div className="min-h-[500px]">
        <h2 className="text-2xl font-bold" style={{ color: 'var(--zcanopy-card-brown)' }}>
          {result.alreadyUpgraded ? 'You are already a broker' : 'Broker account created'}
        </h2>
        <div className="mt-6 rounded-2xl border border-[var(--zcanopy-border)] bg-white p-6 shadow-sm dark:bg-[var(--zcanopy-surface)]">
          <p className="text-sm" style={{ color: 'var(--zcanopy-muted)' }}>
            {result.message || 'Your broker account is ready.'}
          </p>
          {code && (
            <div className="mt-5 rounded-xl border border-dashed border-[var(--zcanopy-primary)] px-5 py-4">
              <p className="text-xs uppercase tracking-wide" style={{ color: 'var(--zcanopy-muted)' }}>
                Your broker code
              </p>
              <p className="mt-1 font-mono text-xl font-bold" style={{ color: 'var(--zcanopy-card-brown)' }}>
                {code}
              </p>
            </div>
          )}
          <p className="mt-5 text-sm" style={{ color: 'var(--zcanopy-muted)' }}>
            Verification is pending. Once ZCanopy has reviewed your account you can list properties and
            receive booking payments. Keep your broker code private — customers use it to find your listings.
          </p>
          <p className="mt-4 text-xs" style={{ color: 'var(--zcanopy-muted)' }}>
            Your customer session stays signed in. You can switch back to your customer bookings at any time.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a
              href={brokerDashboardUrl}
              className="rounded-xl px-5 py-3 text-sm font-semibold text-white shadow-md transition-opacity hover:opacity-90"
              style={{ backgroundColor: 'var(--zcanopy-primary)' }}
            >
              Open Broker Dashboard
            </a>
            <Link
              href={BROKER_LOGIN_URL}
              className="rounded-xl border border-[var(--zcanopy-border)] px-5 py-3 text-sm font-semibold transition-colors hover:bg-[var(--zcanopy-accent-gold)]/10"
              style={{ color: 'var(--zcanopy-card-brown)' }}
            >
              Broker sign in
            </Link>
            <button
              type="button"
              onClick={() => setResult(null)}
              className="rounded-xl border border-[var(--zcanopy-border)] px-5 py-3 text-sm font-semibold transition-colors hover:bg-[var(--zcanopy-accent-gold)]/10"
              style={{ color: 'var(--zcanopy-card-brown)' }}
            >
              Back to form
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[500px]">
      <h2 className="text-2xl font-bold" style={{ color: 'var(--zcanopy-card-brown)' }}>
        Become a Broker
      </h2>
      <p className="mt-2 text-sm" style={{ color: 'var(--zcanopy-muted)' }}>
        Upgrade your customer account to a broker account. Your customer bookings and favourites stay where
        they are; a new broker profile is created for your listings and payouts.
      </p>

      <form
        key={formKey}
        onSubmit={handleSubmit}
        className="mt-6 max-w-2xl rounded-2xl border border-[var(--zcanopy-border)] bg-white p-6 shadow-sm dark:bg-[var(--zcanopy-surface)]"
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-sm font-medium" style={{ color: 'var(--zcanopy-muted)' }}>
              Full name
            </label>
            <input
              name="fullName"
              type="text"
              required
              defaultValue={fullName}
              className="w-full rounded-xl border border-[var(--zcanopy-border)] bg-white px-4 py-3 shadow-sm outline-none transition focus:border-[var(--zcanopy-primary)] focus:ring-2 focus:ring-[var(--zcanopy-primary)]/30 dark:bg-[var(--zcanopy-surface)]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium" style={{ color: 'var(--zcanopy-muted)' }}>
              Email
            </label>
            <input
              name="email"
              type="email"
              required
              defaultValue={profile?.email || ''}
              className="w-full rounded-xl border border-[var(--zcanopy-border)] bg-white px-4 py-3 shadow-sm outline-none transition focus:border-[var(--zcanopy-primary)] focus:ring-2 focus:ring-[var(--zcanopy-primary)]/30 dark:bg-[var(--zcanopy-surface)]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium" style={{ color: 'var(--zcanopy-muted)' }}>
              Phone number
            </label>
            <input
              name="phoneNumber"
              type="tel"
              required
              defaultValue={profile?.phoneNumber || ''}
              placeholder="+256..."
              className="w-full rounded-xl border border-[var(--zcanopy-border)] bg-white px-4 py-3 shadow-sm outline-none transition focus:border-[var(--zcanopy-primary)] focus:ring-2 focus:ring-[var(--zcanopy-primary)]/30 dark:bg-[var(--zcanopy-surface)]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-sm font-medium" style={{ color: 'var(--zcanopy-muted)' }}>
              Brokerage / brand name <span className="text-xs">(optional)</span>
            </label>
            <input
              name="brokerBrandName"
              type="text"
              defaultValue=""
              placeholder="Your brokerage name"
              className="w-full rounded-xl border border-[var(--zcanopy-border)] bg-white px-4 py-3 shadow-sm outline-none transition focus:border-[var(--zcanopy-primary)] focus:ring-2 focus:ring-[var(--zcanopy-primary)]/30 dark:bg-[var(--zcanopy-surface)]"
            />
          </div>
        </div>

        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={submitting}
          className="mt-6 rounded-xl px-5 py-3 text-sm font-semibold tracking-wide text-white shadow-md transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          style={{ backgroundColor: 'var(--zcanopy-primary)' }}
        >
          {submitting ? 'Creating broker account...' : 'Upgrade to broker'}
        </button>
      </form>
    </div>
  );
}
