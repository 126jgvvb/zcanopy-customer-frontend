'use client';

import { useEffect, useState } from 'react';
import useSWR from 'swr';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import type { LucideIcon } from 'lucide-react';
import {
  ArrowRight,
  ChevronRight,
  Heart,
  Home,
  Image as ImageIcon,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  MapPin,
  MessageCircle,
  Receipt,
  ShieldCheck,
  User,
} from 'lucide-react';
import {
  authErrorMessage,
  clearSession,
  getAuthToken,
  getCustomerName,
  webApi,
} from '@/lib/api';
import { safeRedirectPath } from '@/lib/authRedirect';
import { toCdnUrl } from '@/lib/mediaUrl';
import CustomerHelpSupport from '@/components/CustomerHelpSupport';

type ActiveView =
  | 'dashboard'
  | 'favorites'
  | 'bookings'
  | 'find-booking'
  | 'transactions'
  | 'messages'
  | 'notifications'
  | 'profile'
  | 'help'
  | 'upgrade'
  | 'broker-workspace'
  | 'broker-dashboard';

const VALID_VIEWS: ActiveView[] = [
  'dashboard', 'favorites', 'bookings', 'find-booking',
  'transactions', 'messages', 'notifications', 'profile', 'help',
  'upgrade', 'broker-workspace', 'broker-dashboard',
];

const ACCOUNT_SECTIONS: { name: string; view: ActiveView; icon: LucideIcon }[] = [
  { name: 'Dashboard', view: 'dashboard', icon: LayoutDashboard },
  { name: 'Booked Properties', view: 'broker-workspace', icon: Home },
  { name: 'Transactions', view: 'transactions', icon: Receipt },
  { name: 'Saved', view: 'favorites', icon: Heart },
  { name: 'Messages', view: 'messages', icon: MessageCircle },
  { name: 'Settings', view: 'profile', icon: User },
  { name: 'Help', view: 'help', icon: LifeBuoy },
];

const SECTION_ALIASES: Partial<Record<ActiveView, ActiveView>> = {
  bookings: 'broker-workspace',
  'find-booking': 'broker-workspace',
};

function isSectionActive(activeView: ActiveView, view: ActiveView) {
  const resolved = SECTION_ALIASES[activeView] ?? activeView;
  return resolved === view;
}

function formatAmount(amount: unknown) {
  const value = typeof amount === 'number' ? amount : Number(amount);
  return Number.isFinite(value) && value > 0 ? `UGX ${value.toLocaleString()}` : '—';
}

function formatDate(value: unknown) {
  if (!value) return '—';
  const date = new Date(value as string | number);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-UG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function toTitleCase(str: string) {
  return str
    .toLowerCase()
    .split(' ')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function statusTone(status: string) {
  if (['paid', 'completed', 'refunded', 'successful', 'success', 'released', 'approved'].includes(status)) {
    return 'bg-emerald-50 text-emerald-700 ring-emerald-600/20';
  }
  if (['pending', 'processing', 'reversal_stopped'].includes(status)) {
    return 'bg-amber-50 text-amber-700 ring-amber-600/20';
  }
  if (['reversed'].includes(status)) {
    return 'bg-blue-50 text-blue-700 ring-blue-600/20';
  }
  return 'bg-red-50 text-red-700 ring-red-600/20';
}

function statusText(status: string) {
  if (['paid', 'completed', 'successful', 'success'].includes(status)) return 'Paid';
  if (['refunded', 'reversed'].includes(status)) return 'Refunded';
  if (status === 'released') return 'Released';
  if (status === 'approved') return 'Approved';
  if (['pending', 'processing'].includes(status)) return 'Pending';
  if (status === 'reversal_failed') return 'Reversal failed';
  if (status === 'reversal_stopped') return 'Reversal stopped';
  return 'Failed';
}

/** Ticking clock shared by the escrow countdowns. Null until mounted so the
 * server-rendered HTML never disagrees with the first client render. */
function useNow(intervalMs = 1000) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    // Defer the first tick out of the effect body: calling setState
    // synchronously in an effect triggers a cascading render.
    const initial = setTimeout(() => setNow(Date.now()), 0);
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => {
      clearTimeout(initial);
      clearInterval(timer);
    };
  }, [intervalMs]);
  return now;
}

/** Default escrow timeframe (in days) when the customer resets or leaves it unset. */
const DEFAULT_ESCROW_DAYS = 3; // 72 hours

type EscrowUnit = 'minutes' | 'hours' | 'days';

const ESCROW_UNITS: { value: EscrowUnit; label: string; max: number }[] = [
  { value: 'minutes', label: 'Minutes', max: 365 * 24 * 60 },
  { value: 'hours', label: 'Hours', max: 365 * 24 },
  { value: 'days', label: 'Days', max: 365 },
];

function escrowInputFromBooking(booking: {
  escrowDays?: number;
  escrowMinutes?: number;
}): { value: string; unit: EscrowUnit } {
  const minutes = Number(booking.escrowMinutes) || 0;
  if (minutes > 0) {
    if (minutes % 1440 === 0) return { value: String(minutes / 1440), unit: 'days' };
    if (minutes % 60 === 0) return { value: String(minutes / 60), unit: 'hours' };
    return { value: String(minutes), unit: 'minutes' };
  }
  return { value: String(booking.escrowDays || DEFAULT_ESCROW_DAYS), unit: 'days' };
}

/** Inline update/reset controls for a booking's escrow countdown. */
function BookedPropertyEscrowControls({
  booking,
  token,
  onChanged,
}: {
  booking: {
    bookingCode?: string;
    escrowDays?: number;
    escrowMinutes?: number;
    escrowEnabled?: boolean;
  };
  token?: string;
  onChanged: () => void;
}) {
  const initial = escrowInputFromBooking(booking);
  const [timeValue, setTimeValue] = useState(initial.value);
  const [timeUnit, setTimeUnit] = useState<EscrowUnit>(initial.unit);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const next = escrowInputFromBooking(booking);
    setTimeValue(next.value);
    setTimeUnit(next.unit);
  }, [booking.escrowDays, booking.escrowMinutes]);

  const maxTimeValue = ESCROW_UNITS.find((u) => u.value === timeUnit)?.max ?? 365;

  async function update(action: 'set' | 'reset' | 'stop') {
    if (!token || !booking.bookingCode) return;
    if (action === 'stop') {
      const confirmed = window.confirm(
        'Stopping the escrow countdown releases the held funds to the broker, who can then withdraw them.\n\n' +
          'By continuing you confirm that you have received the property and are satisfied with it. ' +
          'This action cannot be undone and the countdown cannot be reset afterwards.\n\n' +
          'Do you want to stop the countdown and release the funds?',
      );
      if (!confirmed) return;
    }
    setBusy(true);
    setNotice(null);
    try {
      if (action === 'stop') {
        const res = await webApi.customer.releaseBookingFunds(token, booking.bookingCode);
        setNotice(res?.message || 'Countdown stopped and funds released');
        onChanged();
        return;
      }
      let payload: { escrowEnabled: boolean; reset?: boolean; escrowDays?: number; escrowMinutes?: number };
      if (action === 'reset') {
        payload = { escrowEnabled: true, reset: true };
      } else {
        const raw = Number(timeValue);
        const value = Number.isFinite(raw) && raw > 0 ? raw : DEFAULT_ESCROW_DAYS;
        if (timeUnit === 'days') {
          payload = {
            escrowEnabled: true,
            escrowDays: Math.max(1, Math.min(365, Math.round(value))),
            escrowMinutes: 0,
          };
        } else {
          const requestedMinutes = timeUnit === 'hours' ? Math.round(value * 60) : Math.round(value);
          payload = {
            escrowEnabled: true,
            escrowDays: DEFAULT_ESCROW_DAYS,
            escrowMinutes: Math.max(1, Math.min(365 * 24 * 60, requestedMinutes)),
          };
        }
      }
      const res = await webApi.customer.updateBookingEscrow(token, booking.bookingCode, payload);
      setNotice(res?.message || 'Escrow settings updated');
      if (action === 'reset') {
        setTimeValue(String(DEFAULT_ESCROW_DAYS * 24));
        setTimeUnit('hours');
      }
      onChanged();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Failed to update escrow settings');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <input
          type="number"
          min={1}
          max={maxTimeValue}
          step="any"
          aria-label="Escrow timeframe"
          value={timeValue}
          onChange={(e) => setTimeValue(e.target.value)}
          disabled={busy}
          className="w-16 rounded-lg border border-black/10 bg-white px-2 py-1 text-xs text-[var(--zcanopy-card-brown)]"
        />
        <select
          aria-label="Escrow timeframe unit"
          value={timeUnit}
          onChange={(e) => setTimeUnit(e.target.value as EscrowUnit)}
          disabled={busy}
          className="rounded-lg border border-black/10 bg-white px-1.5 py-1 text-xs text-[var(--zcanopy-card-brown)]"
        >
          {ESCROW_UNITS.map((unit) => (
            <option key={unit.value} value={unit.value}>{unit.label}</option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => update('set')}
          disabled={busy}
          className="rounded-lg border border-black/10 px-2.5 py-1 text-xs font-semibold text-[var(--zcanopy-card-brown)] transition-colors hover:border-[var(--zcanopy-primary)] hover:text-[var(--zcanopy-primary)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          Update
        </button>
        <button
          type="button"
          onClick={() => update('reset')}
          disabled={busy}
          className="rounded-lg border border-[var(--zcanopy-primary)] px-2.5 py-1 text-xs font-semibold text-[var(--zcanopy-primary)] transition-colors hover:bg-[var(--zcanopy-primary)]/10 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Reset to 72h
        </button>
      </div>
      {booking.escrowEnabled ? (
        <button
          type="button"
          onClick={() => update('stop')}
          disabled={busy}
          className="mt-2 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-md transition-colors hover:bg-emerald-700 active:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <ShieldCheck className="h-4 w-4 shrink-0" />
          Stop countdown &amp; release funds
        </button>
      ) : null}
      {notice ? (
        <p className="mt-1 text-[11px] font-medium text-[var(--zcanopy-primary)]">{notice}</p>
      ) : null}
    </div>
  );
}

/** Compact escrow state/countdown for a booked-property card. */
function escrowCountdownLabel(
  booking: {
    status?: string;
    escrowEnabled?: boolean;
    escrowEndsAt?: string;
    fundsReleased?: boolean;
    fundsReversed?: boolean;
  },
  now: number | null,
) {
  if (booking.fundsReversed || (booking.status || '').toLowerCase() === 'reversed') {
    return { text: 'Funds returned to your phone', className: 'text-[var(--zcanopy-muted)]' };
  }
  if (booking.fundsReleased) {
    return {
      text: 'Funds released to broker',
      className: 'text-[var(--zcanopy-primary)] dark:text-[var(--zcanopy-accent-gold)]',
    };
  }
  if (!booking.escrowEnabled || !booking.escrowEndsAt || now === null) {
    return null;
  }
  const remaining = new Date(booking.escrowEndsAt).getTime() - now;
  if (Number.isNaN(remaining)) return null;
  if (remaining <= 0) {
    return {
      text: 'Escrow expired — refund in progress',
      className: 'text-[var(--zcanopy-muted)]',
    };
  }
  const totalSeconds = Math.floor(remaining / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    text: `Escrow: ${days}d ${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`,
    className: 'text-[var(--zcanopy-primary)] dark:text-[var(--zcanopy-accent-gold)]',
  };
}

/**
 * The payments service stores a free-text `reasonForPayment` rather than a
 * `type` column, so derive a short label from the real reason.
 */
function transactionType(tx: any) {
  if (tx?.isEscrowReversal) return 'Refund';
  const reason = String(tx?.reasonForPayment ?? '').toLowerCase();
  if (reason.includes('reversal') || reason.includes('refund')) return 'Refund';
  if (reason.includes('subscription')) return 'Subscription';
  if (reason.includes('platform') || reason.includes('commission') || reason.includes('service fee')) return 'Platform fee';
  if (reason.includes('withdraw')) return 'Withdrawal';
  if (reason.includes('inspection') || reason.includes('access') || reason.includes('viewing')) return 'Inspection fee';
  if (reason.includes('booking')) return 'Booking';
  return 'Payment';
}

function isRefundTransaction(tx: any) {
  return !!tx?.isEscrowReversal || /refund|reversal/i.test(String(tx?.reasonForPayment ?? ''));
}

// ---- Account navigation (desktop sidebar + mobile pills) ----
function AccountNav({
  activeView,
  onChange,
  variant,
  counts,
}: {
  activeView: ActiveView;
  onChange: (view: ActiveView) => void;
  variant: 'sidebar' | 'pills';
  counts: Partial<Record<ActiveView, number>>;
}) {
  if (variant === 'pills') {
    return (
      <nav aria-label="Account sections" className="flex gap-2 overflow-x-auto pb-0.5">
        {ACCOUNT_SECTIONS.map(({ name, view, icon: Icon }) => {
          const active = isSectionActive(activeView, view);
          const count = counts[view] ?? 0;
          return (
            <button
              key={view}
              type="button"
              onClick={() => onChange(view)}
              aria-current={active ? 'page' : undefined}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? 'border-[var(--zcanopy-card-brown)] bg-[var(--zcanopy-card-brown)] text-white'
                  : 'border-black/10 bg-[var(--zcanopy-surface)] text-[var(--zcanopy-card-brown)] hover:border-[var(--zcanopy-accent-gold)]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {name}
              {count > 0 && (
                <span
                  className={`ml-0.5 rounded-full px-1.5 text-[10px] font-semibold ${
                    active ? 'bg-white/20 text-white' : 'bg-[var(--zcanopy-accent-gold)]/20 text-[var(--zcanopy-primary)]'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    );
  }

  return (
    <nav aria-label="Account sections" className="space-y-1">
      {ACCOUNT_SECTIONS.map(({ name, view, icon: Icon }) => {
        const active = isSectionActive(activeView, view);
        const count = counts[view] ?? 0;
        return (
          <button
            key={view}
            type="button"
            onClick={() => onChange(view)}
            aria-current={active ? 'page' : undefined}
            className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm transition-colors ${
              active
                ? 'bg-[var(--zcanopy-accent-gold)]/15 font-semibold text-[var(--zcanopy-primary)]'
                : 'text-[var(--zcanopy-card-brown)] hover:bg-[var(--zcanopy-accent-gold)]/10'
            }`}
          >
            <Icon className="h-4 w-4" />
            <span className="flex-1 text-left">{name}</span>
            {count > 0 && (
              <span className="rounded-full bg-[var(--zcanopy-accent-gold)]/20 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--zcanopy-primary)]">
                {count}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}

// ---- Section heading ----
function SectionHeading({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-2">
      <div>
        <h2 className="font-display text-xl text-[var(--zcanopy-card-brown)] md:text-2xl">{title}</h2>
        {subtitle && <p className="mt-0.5 text-sm text-[var(--zcanopy-muted)]">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

// ---- Hero / CTA card ----
function HeroBanner() {
  return (
    <section className="overflow-hidden rounded-2xl border border-black/10 bg-[var(--zcanopy-surface)] shadow-sm">
      <div className="p-4 md:p-6">
        <span className="inline-flex items-center rounded-full border border-black/10 bg-[var(--zcanopy-accent-gold)]/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--zcanopy-primary)]">
          Featured
        </span>
        <h2 className="mt-3 font-display text-2xl leading-tight text-[var(--zcanopy-card-brown)] md:text-3xl">
          Find &amp; Lock Your Next Rental Easily
        </h2>
        <p className="mt-2 max-w-md text-sm text-[var(--zcanopy-muted)] md:text-base">
          Browse verified properties, schedule inspections, and secure your next home.
        </p>
        <Link
          href="/properties?view=rent"
          className="mt-4 inline-flex items-center gap-2 rounded-full bg-[var(--zcanopy-primary)] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--zcanopy-primary-alt)]"
        >
          Explore Now
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </section>
  );
}

// ---- Previous Transactions (desktop table + mobile cards) ----
function PreviousTransactions({ token }: { token?: string }) {
  const [filter, setFilter] = useState<'all' | 'refunds'>('all');
  const [showAll, setShowAll] = useState(false);
  const DISPLAY_LIMIT = 8;

  const { data, isLoading } = useSWR(
    token ? ['customer-transactions', token] : null,
    async () => {
      const res = await webApi.customer.getTransactions(token!, 1, 100);
      return res.transactions || [];
    },
    { revalidateOnFocus: false }
  );

  const transactions = data || [];
  const isLoaded = !isLoading && !!data;

  // The payments payload only carries a propertyId, while the booking list is
  // the place that resolves it to a human-readable title. SWR shares this key
  // with BookedProperties, so the request is deduplicated.
  const { data: bookingRows } = useSWR(
    token ? ['customer-booked-properties', token] : null,
    async () => {
      const res = await webApi.customer.getBookings(token!, 1, 50);
      return res.bookings || [];
    },
    { revalidateOnFocus: false }
  );

  const propertyTitleById = new Map<string, string>();
  for (const booking of bookingRows || []) {
    if (booking?.propertyId && booking?.propertyTitle) {
      propertyTitleById.set(String(booking.propertyId), booking.propertyTitle);
    }
  }

  const resolveProperty = (tx: any) => {
    if (tx?.propertyTitle) return tx.propertyTitle;
    if (tx?.propertyId) {
      const title = propertyTitleById.get(String(tx.propertyId));
      if (title) return title;
    }
    return 'Unassigned / General';
  };

  if (!isLoaded) return null;

  const filtered = filter === 'refunds'
    ? transactions.filter(isRefundTransaction)
    : transactions;

  const displayTransactions = showAll ? filtered : filtered.slice(0, DISPLAY_LIMIT);
  const hasMore = filtered.length > DISPLAY_LIMIT;

  return (
    <section className="space-y-4">
      <SectionHeading
        title="Previous Transactions"
        subtitle="Payments and refunds on your bookings."
        action={
          <div className="flex flex-wrap items-center gap-2">
            {(['all', 'refunds'] as const).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setFilter(value)}
                aria-pressed={filter === value}
                className={`rounded-full border px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                  filter === value
                    ? 'border-[var(--zcanopy-card-brown)] bg-[var(--zcanopy-card-brown)] text-white'
                    : 'border-black/10 bg-[var(--zcanopy-surface)] text-[var(--zcanopy-card-brown)] hover:border-[var(--zcanopy-accent-gold)]'
                }`}
              >
                {value}
              </button>
            ))}
          </div>
        }
      />

      {/* Desktop table */}
      <div className="hidden max-h-96 overflow-y-auto overscroll-contain rounded-2xl border border-black/10 bg-[var(--zcanopy-surface)] shadow-sm md:block">
        <table className="w-full text-sm">
          <thead className="sticky top-0 z-10 bg-[var(--zcanopy-surface)]">
            <tr className="border-b border-black/5 text-left">
              <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[var(--zcanopy-muted)]">Property / Booking</th>
              <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[var(--zcanopy-muted)]">Contact / Reference</th>
              <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[var(--zcanopy-muted)]">Type</th>
              <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-[var(--zcanopy-muted)]">Amount</th>
              <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[var(--zcanopy-muted)]">Status</th>
            </tr>
          </thead>
          <tbody>
            {displayTransactions.map((tx, i) => {
              const status = String(tx?.paymentStatus ?? tx?.status ?? 'pending').toLowerCase();
              const type = transactionType(tx);
              const ref = tx?.transactionCode ?? tx?.referenceNumber ?? '—';
              const property = resolveProperty(tx);
              const contact = tx?.customerEmail ?? tx?.clientPhone ?? tx?.customerPhone ?? '—';

              return (
                <tr key={tx?.id ?? i} className="border-b border-black/5 last:border-0 hover:bg-[var(--zcanopy-accent-gold)]/5">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--zcanopy-accent-gold)]/15">
                        <ImageIcon className="h-4 w-4 text-[var(--zcanopy-primary)]" />
                      </span>
                      <span className="line-clamp-2 text-[var(--zcanopy-card-brown)]">{property}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 max-w-[160px]">
                    <p className="line-clamp-1 text-xs text-[var(--zcanopy-card-brown)] truncate" title={contact}>{contact}</p>
                    <p className="text-xs text-[var(--zcanopy-muted)] font-mono">{ref}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className="text-xs font-medium capitalize text-[var(--zcanopy-card-brown)]">{type}</span>
                  </td>
                  <td className="px-4 py-3 text-right font-medium text-[var(--zcanopy-card-brown)]">
                    {formatAmount(tx?.amount)}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${statusTone(status)}`}>
                      {statusText(status)}
                    </span>
                  </td>
                </tr>
              );
            })}
            {displayTransactions.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-[var(--zcanopy-muted)]">
                  No transactions found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
        {hasMore && (
          <div className="border-t border-black/5 px-4 py-3 bg-[var(--zcanopy-background)]/50">
            <button
              type="button"
              onClick={() => setShowAll(true)}
              className="w-full inline-flex items-center justify-center gap-2 text-sm font-medium text-[var(--zcanopy-primary)] hover:underline"
            >
              View all {filtered.length} transactions
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {/* Mobile cards */}
      <div className="space-y-3 md:hidden">
        {displayTransactions.map((tx, i) => {
          const status = String(tx?.paymentStatus ?? tx?.status ?? 'pending').toLowerCase();
          const type = transactionType(tx);
          const ref = tx?.transactionCode ?? tx?.referenceNumber ?? '—';
          const property = resolveProperty(tx);
          const contact = tx?.customerEmail ?? tx?.clientPhone ?? tx?.customerPhone ?? '—';

          return (
            <article key={tx?.id ?? i} className="rounded-2xl border border-black/10 bg-[var(--zcanopy-surface)] p-4 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <p className="text-base font-semibold text-[var(--zcanopy-card-brown)]">{formatAmount(tx?.amount)}</p>
                <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${statusTone(status)}`}>
                  {statusText(status)}
                </span>
              </div>
              <p className="mt-1 text-sm font-medium capitalize text-[var(--zcanopy-muted)]">{type}</p>
              <p className="mt-1 text-xs text-[var(--zcanopy-muted)] truncate" title={`${ref} · ${contact}`}>
                {ref} · {contact}
              </p>
              <div className="mt-3 flex items-center gap-2 border-t border-black/5 pt-3">
                <ImageIcon className="h-4 w-4 shrink-0 text-[var(--zcanopy-primary)]" />
                <span className="line-clamp-2 text-sm text-[var(--zcanopy-card-brown)]">{property}</span>
              </div>
            </article>
          );
        })}
        {displayTransactions.length === 0 && (
          <p className="rounded-2xl border border-black/10 bg-[var(--zcanopy-surface)] p-6 text-center text-sm text-[var(--zcanopy-muted)] shadow-sm">
            No transactions found.
          </p>
        )}
        {hasMore && (
          <div className="rounded-2xl border border-black/10 bg-[var(--zcanopy-background)]/50 p-4 text-center">
            <button
              type="button"
              onClick={() => setShowAll(true)}
              className="inline-flex items-center gap-2 text-sm font-medium text-[var(--zcanopy-primary)] hover:underline"
            >
              View all {filtered.length} transactions
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

// ---- Booked Properties ----
function BookedProperties({ token, columns = 1 }: { token?: string; columns?: 1 | 2 }) {
  const { data, isLoading, mutate } = useSWR(
    token ? ['customer-booked-properties', token] : null,
    async () => {
      const res = await webApi.customer.getBookings(token!, 1, 50);
      return res.bookings || [];
    },
    { revalidateOnFocus: false }
  );

  const bookings = data || [];
  const isLoaded = !isLoading && !!data;
  const now = useNow();

  if (!isLoaded) {
    return (
      <p className="rounded-2xl border border-black/10 bg-[var(--zcanopy-surface)] p-6 text-center text-sm text-[var(--zcanopy-muted)] shadow-sm">
        Loading booked properties…
      </p>
    );
  }

  return (
    <section className="space-y-4">
      <SectionHeading
        title="Booked Properties"
        subtitle="Homes you have reserved with ZCanopy."
        action={
          <Link
            href="/customer?view=broker-workspace"
            className="inline-flex items-center gap-1 text-sm font-medium text-[var(--zcanopy-primary)] hover:underline"
          >
            See all
            <ChevronRight className="h-4 w-4" />
          </Link>
        }
      />

      <div className={columns === 2 ? 'grid gap-4 sm:grid-cols-2' : 'grid gap-4'}>
        {bookings.map((b, i) => {
          const status = String(b?.status ?? 'pending').toLowerCase();
          const title = b?.propertyTitle ?? b?.title ?? 'Untitled Property';
          const location = toTitleCase(b?.location ?? 'Location not set');
          const amount = Number(b?.amount ?? 0);
          const price = Number(b?.price ?? 0);
          const listingKind = String(b?.listingKind ?? 'rent').toLowerCase();
          const image = toCdnUrl(
            Array.isArray(b?.imageUrl) ? b?.imageUrl[0] : b?.imageUrl ?? b?.image,
          );
          const href = b?.propertyId ? `/properties/${b.propertyId}` : '/properties';
          const dateLabel = formatDate(b?.date);
          const bookingCode = b?.bookingCode ?? b?.referenceNumber ?? b?.id;

          const fundsReleased = !!b?.fundsReleased;
          const fundsReversed = !!b?.fundsReversed || status === 'reversed';
          const escrow = escrowCountdownLabel(b, now);
          const escrowEditable =
            !!b?.bookingCode &&
            !fundsReleased &&
            !fundsReversed &&
            !!(b?.escrowEndsAt || (b?.escrowAmount || 0) > 0);

          const statusLabel = fundsReversed
            ? 'Refunded'
            : fundsReleased
              ? 'Funds released'
              : status === 'approved'
                ? 'Approved'
                : status === 'booked'
                  ? 'Booked'
                  : status === 'active'
                    ? 'Active'
                    : status === 'declined'
                      ? 'Declined'
                      : status === 'released'
                        ? 'Released'
                        : status === 'pending'
                          ? 'Pending'
                          : status.charAt(0).toUpperCase() + status.slice(1);

          const statusBadge = fundsReversed
            ? 'bg-blue-600 text-white'
            : fundsReleased || status === 'approved'
              ? 'bg-emerald-600 text-white'
              : status === 'pending'
                ? 'bg-amber-600 text-white'
                : status === 'declined'
                  ? 'bg-red-600 text-white'
                  : 'bg-[var(--zcanopy-primary)] text-white';

          return (
            <article
              key={b?.id ?? i}
              className="group overflow-hidden rounded-2xl border border-black/10 bg-[var(--zcanopy-surface)] shadow-sm transition-shadow hover:shadow-md"
            >
              <Link href={href} className="block">
                <div className="relative h-40 w-full overflow-hidden bg-[var(--zcanopy-accent-gold)]/15">
                  {image ? (
                    <img
                      src={image}
                      alt={title}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-[var(--zcanopy-accent-gold)]">
                      <ImageIcon className="h-7 w-7" />
                      <span className="text-[10px] font-semibold uppercase tracking-[0.18em]">ZCanopy</span>
                    </div>
                  )}
                  <span className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-[11px] font-semibold shadow-sm ${statusBadge}`}>
                    {statusLabel}
                  </span>
                </div>
              </Link>

              <div className="p-4 md:p-6">
                <h3 className="line-clamp-2 font-semibold text-[var(--zcanopy-card-brown)]">{title}</h3>
                <p className="mt-1 flex items-center gap-1 text-sm text-[var(--zcanopy-muted)]">
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  <span className="line-clamp-1">{location}</span>
                </p>
                <div className="mt-3 space-y-1.5 border-t border-black/5 pt-3">
                  <div className="flex items-end justify-between gap-2">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--zcanopy-muted)]">
                        {listingKind === 'sale' ? 'Asking price' : 'Monthly rent'}
                      </p>
                      <p className="text-sm font-semibold text-[var(--zcanopy-primary)]">
                        {price > 0
                          ? `UGX ${price.toLocaleString()}${listingKind === 'sale' ? '' : '/mo'}`
                          : 'Price on request'}
                      </p>
                    </div>
                    <span className="text-xs text-[var(--zcanopy-muted)]">{dateLabel}</span>
                  </div>
                  <p className="text-[11px] font-medium text-[var(--zcanopy-card-brown)]">
                    Inspection fee: {amount > 0 ? `UGX ${amount.toLocaleString()}` : '—'}
                  </p>
                  {bookingCode && (
                    <p className="text-[10px] text-[var(--zcanopy-muted)] font-mono">
                      Booking: {bookingCode}
                    </p>
                  )}
                  {escrow && (
                    <div className="mt-2 rounded-xl bg-emerald-600 px-3 py-2 text-white shadow-sm">
                      <p className="text-xs font-semibold uppercase tracking-wide text-emerald-50">
                        Escrow countdown
                      </p>
                      <p className="mt-0.5 font-mono text-base font-bold tabular-nums sm:text-lg">
                        {escrow.text}
                      </p>
                    </div>
                  )}
                  {escrowEditable && b?.escrowEnabled === false && (
                    <p className="mt-2 text-[11px] font-medium text-[var(--zcanopy-muted)]">
                      Countdown stopped — the funds stay held until you approve and release them.
                    </p>
                  )}
                  {escrowEditable && (
                    <BookedPropertyEscrowControls
                      booking={b}
                      token={token}
                      onChanged={() => {
                        mutate();
                      }}
                    />
                  )}
                </div>
              </div>
            </article>
          );
        })}
        {bookings.length === 0 && (
          <p className="rounded-2xl border border-black/10 bg-[var(--zcanopy-surface)] p-6 text-center text-sm text-[var(--zcanopy-muted)] shadow-sm">
            No booked properties yet.
          </p>
        )}
      </div>
    </section>
  );
}

// ---- Empty section ----
function EmptySection({
  icon: Icon,
  title,
  description,
  cta,
  href,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  cta: string;
  href: string;
}) {
  return (
    <section className="space-y-4">
      <SectionHeading title={title} />
      <div className="flex flex-col items-center rounded-2xl border border-black/10 bg-[var(--zcanopy-surface)] p-8 text-center shadow-sm">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--zcanopy-accent-gold)]/15">
          <Icon className="h-6 w-6 text-[var(--zcanopy-primary)]" />
        </span>
        <p className="mt-3 text-sm text-[var(--zcanopy-muted)]">{description}</p>
        <Link
          href={href}
          className="mt-4 inline-flex items-center gap-2 rounded-full bg-[var(--zcanopy-primary)] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--zcanopy-primary-alt)]"
        >
          {cta}
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </section>
  );
}

// ---- Settings ----
function AccountSettingsPanel({ name }: { name: string }) {
  const displayName = name || 'Customer';
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || 'Z';

  return (
    <section className="space-y-4">
      <SectionHeading title="Settings" subtitle="Manage your profile and account preferences." />
      <div className="rounded-2xl border border-black/10 bg-[var(--zcanopy-surface)] p-4 shadow-sm md:p-6">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--zcanopy-primary)] text-base font-semibold text-white">
            {initials}
          </span>
          <div className="min-w-0">
            <p className="truncate font-semibold text-[var(--zcanopy-card-brown)]">{displayName}</p>
            <p className="text-sm text-[var(--zcanopy-muted)]">ZCanopy customer</p>
          </div>
        </div>
        <div className="mt-5 grid gap-2 sm:grid-cols-2">
          <Link
            href="/customer/profile"
            className="flex items-center justify-between rounded-xl border border-black/10 px-4 py-3 text-sm font-medium text-[var(--zcanopy-card-brown)] transition-colors hover:border-[var(--zcanopy-accent-gold)]"
          >
            Edit profile
            <ChevronRight className="h-4 w-4 text-[var(--zcanopy-muted)]" />
          </Link>
          <Link
            href="/properties"
            className="flex items-center justify-between rounded-xl border border-black/10 px-4 py-3 text-sm font-medium text-[var(--zcanopy-card-brown)] transition-colors hover:border-[var(--zcanopy-accent-gold)]"
          >
            Browse properties
            <ChevronRight className="h-4 w-4 text-[var(--zcanopy-muted)]" />
          </Link>
        </div>
      </div>
    </section>
  );
}

// ---- Dashboard home ----
function DashboardHome({ token }: { token: string }) {
  return (
    <div className="space-y-6">
      <HeroBanner />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-1">
          <BookedProperties token={token} />
        </div>
        <div className="lg:col-span-2 min-w-0">
          <PreviousTransactions token={token} />
        </div>
      </div>
    </div>
  );
}

export default function CustomerPage() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [activeView, setActiveView] = useState<ActiveView>('dashboard');
  const [notificationCount, setNotificationCount] = useState(0);
  const [token, setToken] = useState<string | null>(null);

  const requestedView = searchParams.get('view');
  const redirectTarget = safeRedirectPath(searchParams.get('redirect') || searchParams.get('from'));

  // Restore the session on load so a refresh keeps the customer signed in.
  useEffect(() => {
    const stored = getAuthToken();
    if (stored) {
      setToken(stored);
      const storedName = getCustomerName();
      if (storedName) setCustomerName(storedName);
    }
    setReady(true);
  }, []);

  // Honour ?view=<tab> deep links, otherwise restore the last section.
  useEffect(() => {
    if (requestedView && VALID_VIEWS.includes(requestedView as ActiveView)) {
      setActiveView(requestedView as ActiveView);
      return;
    }
    if (typeof window !== 'undefined') {
      const stored = window.localStorage.getItem('activeView') as ActiveView | null;
      if (stored && VALID_VIEWS.includes(stored)) setActiveView(stored);
    }
  }, [requestedView]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('activeView', activeView);
    }
  }, [activeView]);

  useEffect(() => {
    if (redirectTarget && token) {
      router.replace(redirectTarget, { scroll: false });
    }
  }, [token, redirectTarget, router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const result = await webApi.customer.login({ email, password });
      const session = (result as { session?: { sessionToken?: string; sessionId?: string } }).session;
      const sessionToken = session?.sessionToken;
      if (!sessionToken) {
        setError('Login failed - invalid session');
        return;
      }
      if (typeof window !== 'undefined') {
        localStorage.setItem('zcanopy_token', sessionToken);
        localStorage.setItem('zcanopy_customer_name', customerName || 'Customer');
      }
      setToken(sessionToken);
      setCustomerName(customerName || 'Customer');
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = () => {
    const returnTo = window.location.pathname + window.location.search;
    window.location.href = `/api/auth/google?redirect_uri=${encodeURIComponent(returnTo)}`;
  };

  const handleLogout = () => {
    clearSession();
    if (typeof window !== 'undefined') {
      // `clearSession` only clears the generic session keys, so remove the
      // customer auth token explicitly or the restore effect would sign us
      // straight back in.
      window.localStorage.removeItem('zcanopy_token');
      window.localStorage.removeItem('zcanopy_customer_name');
      window.localStorage.removeItem('activeView');
      document.cookie = 'zcanopy_token=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/;SameSite=Lax';
      setToken(null);
      window.location.href = '/customer';
    }
  };

  const summaryKey = token ? ['customer-summary', token] : null;
  const { data: summary } = useSWR(summaryKey, async () => {
    const notifRes = await webApi.customer.getNotifications(token!, 1, 20);
    return { notifications: notifRes.unreadCount || 0 };
  }, {
    revalidateOnFocus: false,
    revalidateOnReconnect: true,
    dedupingInterval: 5000,
    fallbackData: { notifications: 0 },
  });

  useEffect(() => {
    if (!summary) return;
    setNotificationCount(summary.notifications);
  }, [summary]);

  if (!ready) {
    return <div className="min-h-[calc(100vh-4rem)] bg-[var(--zcanopy-background)]" />;
  }

  if (!token) {
    return (
      <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-[var(--zcanopy-background)] px-4 py-12">
        <div className="w-full max-w-sm rounded-2xl border border-black/10 bg-[var(--zcanopy-surface)] p-6 shadow-sm md:p-8">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--zcanopy-muted)]">
            ZCanopy account
          </p>
          <h1 className="mt-1 font-display text-2xl text-[var(--zcanopy-card-brown)]">Welcome Back!</h1>
          <p className="mt-1 text-sm text-[var(--zcanopy-muted)]">
            Sign in to view your dashboard, bookings and transactions.
          </p>
          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label className="block text-sm font-medium text-[var(--zcanopy-muted)]">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="mt-1 w-full rounded-xl border border-black/10 bg-white px-4 py-3 text-sm shadow-sm outline-none transition focus:border-[var(--zcanopy-primary)] focus:ring-2 focus:ring-amber-500/30 dark:bg-[var(--zcanopy-surface)]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[var(--zcanopy-muted)]">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="mt-1 w-full rounded-xl border border-black/10 bg-white px-4 py-3 text-sm shadow-sm outline-none transition focus:border-[var(--zcanopy-primary)] focus:ring-2 focus:ring-amber-500/30 dark:bg-[var(--zcanopy-surface)]"
              />
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-[var(--zcanopy-primary)] px-4 py-3 text-sm font-semibold tracking-wide text-white shadow-md transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <div className="mt-6">
            <div className="relative flex items-center justify-center">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-black/10" />
              </div>
              <div className="relative bg-[var(--zcanopy-surface)] px-3 text-xs font-medium uppercase tracking-wide text-[var(--zcanopy-muted)]">
                Or continue with
              </div>
            </div>
            <button
              type="button"
              onClick={handleGoogleLogin}
              className="mt-4 flex w-full items-center justify-center gap-3 rounded-xl border border-black/10 bg-white px-4 py-3 text-sm font-semibold text-[var(--zcanopy-card-brown)] shadow-sm transition-colors hover:bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--zcanopy-primary)]/40 dark:bg-[var(--zcanopy-surface)] dark:hover:bg-white/5"
            >
              <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
              </svg>
              Continue with Google
            </button>
            <p className="mt-5 text-center text-sm text-[var(--zcanopy-muted)]">
              Don&apos;t have an account?{' '}
              <a href="/customer/signup" className="font-semibold text-[var(--zcanopy-primary)] hover:underline">
                Register
              </a>
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Only genuinely unread items get a badge. Transaction totals and all-time
  // booking counts are informational, so they stay out of the navigation.
  const navCounts: Partial<Record<ActiveView, number>> = {
    messages: notificationCount,
  };

  function scrollToTopOnMobile() {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  const changeView = (view: ActiveView) => {
    setActiveView(view);
    scrollToTopOnMobile();
  };

  let content: React.ReactNode;
  if (activeView === 'transactions') {
    content = <PreviousTransactions token={token} />;
  } else if (activeView === 'broker-workspace' || activeView === 'bookings') {
    content = <BookedProperties token={token} columns={2} />;
  } else if (activeView === 'favorites') {
    content = (
      <EmptySection
        icon={Heart}
        title="Saved"
        description="You have not saved any properties yet. Tap the heart on a listing to keep it here."
        cta="Explore properties"
        href="/properties"
      />
    );
  } else if (activeView === 'messages') {
    content = (
      <EmptySection
        icon={MessageCircle}
        title="Messages"
        description="No new messages. Conversations with brokers will appear here."
        cta="Browse properties"
        href="/properties"
      />
    );
  } else if (activeView === 'profile') {
    content = <AccountSettingsPanel name={customerName} />;
  } else if (activeView === 'help') {
    content = <CustomerHelpSupport token={token} />;
  } else {
    content = <DashboardHome token={token} />;
  }

  return (
    <div className="min-h-screen bg-[var(--zcanopy-background)]">
      {/* Mobile: compact, scrollable section pills under the global header */}
      <div className="sticky top-16 z-30 border-b border-black/5 bg-[var(--zcanopy-background)]/95 backdrop-blur lg:hidden">
        <div className="mx-auto max-w-7xl px-3 py-2 sm:px-6">
          <AccountNav
            activeView={activeView}
            onChange={changeView}
            variant="pills"
            counts={navCounts}
          />
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-3 pb-24 pt-4 sm:px-6 md:pb-12 lg:px-8 lg:pt-8">
        <div className="lg:flex lg:items-start lg:gap-8">
          {/* Desktop sidebar */}
          <aside className="hidden lg:sticky lg:top-20 lg:flex lg:w-60 lg:shrink-0 lg:self-start lg:flex-col">
            <div className="rounded-2xl border border-black/10 bg-[var(--zcanopy-surface)] p-4 md:p-6 shadow-sm">
              <div className="flex items-center gap-3 px-1 pb-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--zcanopy-primary)]">
                  <User className="h-5 w-5 text-white" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[var(--zcanopy-card-brown)]">
                    {customerName || 'Customer'}
                  </p>
                  <p className="truncate text-xs text-[var(--zcanopy-muted)]">ZCanopy account</p>
                </div>
              </div>
              <div className="border-t border-black/5 pt-3">
                <AccountNav
                  activeView={activeView}
                  onChange={changeView}
                  variant="sidebar"
                  counts={navCounts}
                />
              </div>
              <div className="mt-3 border-t border-black/5 pt-3">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-[var(--zcanopy-card-brown)] transition-colors hover:bg-[var(--zcanopy-accent-gold)]/10"
                >
                  <LogOut className="h-4 w-4" />
                  Logout
                </button>
              </div>
            </div>
          </aside>

          {/* Main workspace */}
          <main className="min-w-0 flex-1">
            <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--zcanopy-muted)]">
                  Account
                </p>
                <h1 className="mt-1 font-display text-2xl text-[var(--zcanopy-card-brown)] md:text-3xl">
                  Welcome Back{customerName ? ', ' + customerName : ''}!
                </h1>
                <p className="mt-1 text-sm text-[var(--zcanopy-muted)]">
                  Bookings, payments and saved homes in one place.
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-[var(--zcanopy-surface)] px-3 py-1.5 text-xs font-medium text-[var(--zcanopy-card-brown)] shadow-sm transition-colors hover:border-[var(--zcanopy-accent-gold)] lg:hidden"
              >
                <LogOut className="h-3.5 w-3.5" />
                Logout
              </button>
            </header>

            {content}
          </main>
        </div>
      </div>
    </div>
  );
}
