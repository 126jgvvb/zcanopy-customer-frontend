'use client';

import { useState, useEffect } from 'react';
import useSWR from 'swr';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { webApi, authErrorMessage, clearSession } from '@/lib/api';
import {
  Heart,
  CalendarCheck,
  Search,
  Receipt,
  MessageCircle,
  Bell,
  User,
  LayoutDashboard,
  Eye,
  EyeOff,
  Menu,
  X,
  LifeBuoy,
  Briefcase,
  ExternalLink,
  ChevronDown,
  LogOut,
  Mail,
  Home,
  Truck,
  Folder,
  Shield,
  Image,
} from 'lucide-react';
import CustomerHelpSupport from '@/components/CustomerHelpSupport';
import { safeRedirectPath, withRedirect } from '@/lib/authRedirect';
import { BROKER_HANDOFF_URL, BROKER_LOGIN_URL } from '@/lib/navigation';

// ---- Hero banner component ----
function HeroBanner() {
  return (
    <section className="lg:col-span-1 col-span-full bg-[var(--zcanopy-surface)] rounded-2xl overflow-hidden lg:max-w-2xl mx-auto mt-6 md:mt-10">
      <div className="relative h-64 flex items-end p-6 lg:p-8">
        <div className="absolute right-0 top-0 w-64 h-64 bg-[var(--zcanopy-primary)] rounded-2xl -translate-y-1/2 translate-x-1/2 opacity-5 after:content-none after:hidden">
          <svg viewBox="0 0 200 200" className="absolute inset-0 w-full h-full object-cover">
            <path d="M100 20 C60 20 30 50 30 85 C30 130 60 160 100 160 C140 160 170 130 170 85 C170 50 140 20 100 20 Z" fill="#{String('FFF').padStart(6,'F')}" />
            <path d="M100 120 C70 120 45 150 45 180 C45 210 70 240 100 240 C130 240 155 210 155 180 C155 150 130 120 100 120 Z" fill="#{String('111').padStart(3,'1')}" />
          </svg>
        </div>
        <div>
          <h1 className="text-2xl lg:text-3xl font-bold text-white">
            Find &amp; Lock Your Next Rental Easily
          </h1>
          <p className="mt-2 text-lg lg:text-xl text-white/80">
            Browse verified properties, schedule inspections, and secure your next home.
          </p>
          <Link
            href="/properties?view=rent"
            className="mt-4 inline-flex items-center gap-2 rounded-md bg-white px-5 py-3 text-sm font-semibold text-[var(--zcanopy-card-brown)] hover:bg-[var(--zcanopy-accent-gold)]/10 transition-colors"
          >
            Explore Now
            <svg viewBox="0 0 24 24" width="18" height="18">
              <path fill="none" stroke="currentColor" stroke-width="2.5" d="M5 12h14M12 5l7 7-7 7"/>
            </svg>
          </Link>
        </div>
      </div>
    </section>
  );
}

// ---- Previous Transactions Table ----
function PreviousTransactions({token}: {token?: string}) {
  const { data, error, isLoading } = useSWR(
    token ? ['customer-transactions', token] : null,
    async () => {
      const res = await webApi.customer.getTransactions(token!, 1, 100);
      return res.transactions || [];
    },
    { revalidateOnFocus: false }
  );

  const transactions = data || [];
  const isLoaded = !isLoading && !!data;

  if (!isLoaded) return null;

  return (
    <section className="lg:col-span-1 col-span-full space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-[var(--zcanopy-card-brown)] mb-3">Previous Transactions</h2>
        <p className="text-sm text-[var(--zcanopy-muted)] mb-4">
          Filter: <Link href="/customer?view=transactions" className="text-[var(--zcanopy-primary)] hover:underline">All</Link>
          <span className="mx-2">|</span>
          <Link href="/customer?view=transactions" className="text-[var(--zcanopy-primary)] hover:underline">Refunds</Link>
        </p>
      </div>

      <div className="overflow-x-auto rounded-xl border bg-white p-4 shadow-sm dark:bg-[var(--zcanopy-surface)]">
        <table className="w-full">
          <thead>
            <tr className="border-b bg-[var(--zcanopy-muted)]/10">
              <th className="text-left text-xs font-medium text-[var(--zcanopy-muted)] p-3">Property / Booking</th>
              <th className="text-left text-xs font-medium text-[var(--zcanopy-muted)] p-3">Contact / Reference</th>
              <th className="text-left text-xs font-medium text-[var(--zcanopy-muted)] p-3">Type</th>
              <th className="text-right text-xs font-medium text-[var(--zcanopy-muted)] p-3">Amount</th>
              <th className="text-left text-xs font-medium text-[var(--zcanopy-muted)] p-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {transactions.map((tx, i) => {
              const status = (tx?.paymentStatus ?? tx?.status ?? 'completed').toString().toLowerCase();
              const type = (tx?.type ?? 'Inspection Fee').toString();
              const amount = tx?.amount ?? 0;
              const ref = tx?.transactionCode ?? tx?.referenceNumber ?? '—';
              const prop = tx?.propertyTitle ?? tx?.propertyName ?? '—';
              const email = tx?.customerEmail ?? tx?.customerPhone ?? '—';

              const statusBg = status === 'paid' || status === 'completed' || status === 'refunded'
                ? 'bg-green-100 text-green-800'
                : status === 'pending'
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-red-100 text-red-800';

              return (
                <tr key={i} className="border-b hover:bg-[var(--zcanopy-accent-gold)]/5 transition-colors">
                  <td className="p-3">
                    <div className="h-8 w-8 rounded-full bg-[var(--zcanopy-accent-gold)]/20 flex items-center justify-center">
                      <Photo className="h-4 w-4 text-[var(--zcanopy-primary)]" />
                    </div>
                    <p className="mt-1 text-sm">{prop}</p>
                  </td>
                  <td className="p-3">
                    <p className="text-xs line-clamp-1">{email}</p>
                    <p className="text-xs opacity-60">{ref}</p>
                  </td>
                  <td className="p-3">
                    <span className="capitalize text-xs font-medium">{type}</span>
                  </td>
                  <td className="p-3 text-right">
                    <p className="font-medium">{amount > 0 ? `UGX ${amount.toLocaleString()}` : '—'}</p>
                  </td>
                  <td className="p-3">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs font-medium ${statusBg}`}
                    >
                      {status === 'paid' || status === 'completed' || status === 'refunded'
                        ? 'Paid'
                        : status === 'pending'
                          ? 'Pending'
                          : 'Failed'}
                    </span>
                  </td>
                </tr>
              );
            })}
            {transactions.length === 0 && (
              <tr>
                <td colSpan={5} className="p-6 text-center text-[var(--zcanopy-muted)]">
                  No transactions found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// ---- Booked Properties Cards ----
function BookedProperties({token}: {token?: string}) {
  const { data, error, isLoading } = useSWR(
    token ? ['customer-booked-properties', token] : null,
    async () => {
      const res = await webApi.customer.getBookings(token, 1, 50);
      return res.bookings || res.data || res.items || [];
    },
    { revalidateOnFocus: false }
  );

  const bookings = data || [];
  const isLoaded = !isLoading && !!data;

  if (!isLoaded) return <div className="py-8 text-center text-[var(--zcanopy-muted)]">Loading booked properties…</div>;

  return (
    <section className="lg:col-span-1 col-span-full space-y-4">
      <div className="flex justify-between items-center border-b pb-3 mb-4">
        <h2 className="text-xl font-semibold text-[var(--zcanopy-card-brown)]">Booked Properties</h2>
        <a href="#"
           className="text-sm text-[var(--zcanopy-primary)] hover:underline">
          See All
        </a>
      </div>

      <div className="space-y-3">
        {bookings.map((b, i) => {
          const status = (b?.status ?? 'active').toString().toLowerCase();
          const title = b?.propertyTitle ?? b?.title ?? 'Untitled Property';
          const location = b?.location ?? b?.neighborhood ?? 'Location not set';
          const rate = b?.amount ?? b?.rent ?? 0;
          const image = b?.imageUrl ? b?.imageUrl[0] ?? b?.image : undefined;
          const inspection = (b?.inspectionStatus ?? b?.bookingState).toString().toLowerCase();

          const statusLabel = inspection
            .includes('booked') || inspection.includes('locked')
            ? 'Inspection Booked'
            : inspection.includes('active')
              ? 'Active'
              : 'Available';

          const statusBg = status === 'active' || status === 'booked'
            ? 'bg-[var(--zcanopy-primary)]/20 text-[var(--zcanopy-primary)]'
            : 'bg-[var(--zcanopy-accent-gold)]/20 text-[var(--zcanopy-accent-gold)]';

          return (
            <article
              key={i}
              className="group rounded-xl overflow-hidden border bg-white dark:bg-[var(--zcanopy-surface)] hover-shadow-lg transition-shadow"
              style={{ boxShadow: '0 1px 2px 0 rgb(0 0 0 / 0.05), 0 1px 3px 0 rgb(0 0 0 / 0.1), 0 2px 4px -1px rgb(0 0 0 / 0.1)' }}
            >
              <a href="#">
                <div className="relative">
                  {image && (
                    <img
                      src={image}
                      alt={title}
                      className="w-full h-48 object-cover transition-transform group-hover:scale-[1.02]"
                    />
                  )}
                  {(!image || b?.status === 'active') && (
                    <div
                      className={`absolute left-0 bottom-0 rounded-t-xl ${statusBg} px-2.5 py-1 text-xs font-medium`}
                    >
                      {statusLabel}
                    </div>
                  )}
                  {!image && (
                    <div
                      className="absolute left-0 bottom-0 rounded-t-xl bg-[var(--zcanopy-accent-gold)]/20 text-[var(--zcanopy-accent-gold)] px-2.5 py-1 text-xs font-medium">
                      No image
                    </div>
                  )}
                </div>
              </a>
              <div className="p-4">
                <h3 className="font-semibold line-clamp-2 text-[var(--zcanopy-card-brown)]">{title}</h3>
                <p className="mt-1 text-sm line-clamp-1 text-[var(--zcanopy-muted)]">{location}</p>
                <p className="mt-2 flex justify-between items-center">
                  <span className="text-xs font-medium opacity-70">
                    {rate > 0 ? `UGX ${rate.toLocaleString()}/mo` : 'Rate n/a'}
                  </span>
                  <span className="text-xs font-medium opacity-60">
                    {new Date(b?.createdAt ?? Date.now()).toLocaleDateString('en-UG', {
                      year: 'numeric',
                      month: 'short',
                    })}
                  </span>
                </p>
              </div>
            </article>
          );
        })}
        {bookings.length === 0 && (
          <p className="p-4 text-center text-[var(--zcanopy-muted)]">
            No booked properties yet.
          </p>
        )}
      </div>
    </section>
  );
}

// ---- Sidebar Navigation ----
function SidebarNav({token}: {token?: string}, setActiveView: (view: ActiveView) => void) {
  const navItems = [
    { name: 'Dashboard', view: 'dashboard', icon: LayoutDashboard },
    { name: 'Booked Properties', view: 'broker-workspace', icon: Home },
    { name: 'Transactions', view: 'transactions', icon: Receipt },
    { name: 'Saved', view: 'favorites', icon: Heart },
    { name: 'Messages', view: 'messages', icon: MessageCircle },
    { name: 'Settings', view: 'profile', icon: User },
  ];

  return (
    <aside
      className="lg:w-64 w-full lg:flex lg:flex-shrink-0 flex-shrink-0 flex-col h-screen border-r bg-[var(--zcanopy-surface)] border-r-[var(--zcanopy-border)]"
    >
      <div className="p-6 border-b border-[var(--zcanopy-border)]">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-full bg-[var(--zcanopy-primary)] flex items-center justify-center">
            <User className="h-5 w-5 text-white" />
          </div>
          <div>
            <p className="font-semibold text-[var(--zcanopy-card-brown)]">Welcome Back!</p>
            <p className="text-sm text-[var(--zcanopy-muted)]">
              {token ? 'Customer' : 'Sign in'}
            </p>
          </div>
        </div>
      </div>

      <nav className="flex-1 pt-2">
        <ul className="space-y-1 px-1">
          {navItems.map((item) => {
            const isActive = item.view === (typeof window !== 'undefined' ? window.localStorage.getItem('activeView') || 'dashboard' : 'dashboard');
            const bgClass = isActive
              ? 'bg-[var(--zcanopy-accent-gold)]/10'
              : 'hover:bg-[var(--zcanopy-accent-gold)]/10';
            const textClass = isActive
              ? 'text-[var(--zcanopy-primary)]'
              : 'text-[var(--zcanopy-card-brown)]';
            const fontClass = isActive ? 'font-medium' : 'text-sm';

            return (
              <li key={item.view} className="rounded-md py-2.5 px-3 cursor-pointer select-none">
                <Link
                  href="#"
                  onClick={() => {
                    setActiveView(item.view as ActiveView);
                    if (typeof window !== 'undefined') {
                      window.localStorage.setItem('activeView', item.view);
                    }
                  }}
                  className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors ${bgClass} ${textClass} ${fontClass}`}
                >
                  {item.icon}
                  <span>{item.name}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="p-3 border-t border-[var(--zcanopy-border)] mt-auto">
        <button
          onClick={() => {
            if (typeof window !== 'undefined') {
              clearSession();
              window.location.href = '/customer';
            }
          }}
          className="w-full rounded-md px-3 py-2.5 text-sm font-medium text-[var(--zcanopy-card-brown)] hover:bg-[var(--zcanopy-accent-gold)]/10 transition-colors"
        >
          Logout
        </button>
      </div>
    </aside>
  );
}

// ---- Mobile Sidebar Trigger ----
function MobileSidebarTrigger({open, setOpen}: {open: boolean; setOpen: (v: boolean) => void}) {
  return (
    <button
      className="lg:hidden flex items-center gap-2 rounded-md px-3 py-2 text-[var(--zcanopy-card-brown)] hover:bg-[var(--zcanopy-accent-gold)]/10 transition-colors"
      onClick={() => setOpen(!open)}
    >
      <svg
        viewBox="0 0 24 24"
        className="h-5 w-5"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
      >
        <path d="M4 6h16M4 12h16M4 18h16" />
      </svg>
      <span>{open ? 'Close' : 'Menu'}</span>
    </button>
  );
}

type ActiveView = 'dashboard' | 'favorites' | 'bookings' | 'find-booking' | 'transactions' | 'messages' | 'notifications' | 'profile' | 'help' | 'upgrade' | 'broker-workspace' | 'broker-dashboard';

const VALID_VIEWS: ActiveView[] = [
  'dashboard', 'favorites', 'bookings', 'find-booking',
  'transactions', 'messages', 'notifications', 'profile', 'help',
  'upgrade', 'broker-workspace', 'broker-dashboard',
];

export default function CustomerPage() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [activeView, setActiveView] = useState<ActiveView>('dashboard');
  const [notificationCount, setNotificationCount] = useState(0);
  const [transactionCount, setTransactionCount] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [token, setToken] = useState<string | null>(null);

  // Honours ?view=<tab> deep links
  const requestedView = searchParams.get('view');
  useEffect(() => {
    if (requestedView && VALID_VIEWS.includes(requestedView as ActiveView)) {
      setActiveView(requestedView as ActiveView);
    }
  }, [requestedView]);

  useEffect(() => {
    if (!token) return;
    if (requestedView && VALID_VIEWS.includes(requestedView as ActiveView)) return;
    setActiveView('dashboard');
  }, [token, requestedView]);

  useEffect(() => {
    if (!token) return;
    const name = localStorage.getItem('zcanopy_customer_name');
    if (name) setCustomerName(name);
    setLoggedIn(true);
  }, [token]);

  useEffect(() => {
    if (loggedIn && redirectTarget) {
      router.replace(redirectTarget, { scroll: false });
    }
  }, [loggedIn, redirectTarget, router]);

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
      setLoggedIn(true);
      setCustomerName(customerName || 'Customer');
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = () => {
    const returnTo = router.pathname + router.search;
    window.location.href = `/api/auth/google?redirect_uri=${encodeURIComponent(returnTo)}`;
  };

  // Persist active view for sidebar
  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('activeView', activeView);
    }
  }, [activeView]);

  // Fetch transaction/book counts based on active view
  const summaryKey = token ? ['customer-summary', token] : null;
  const { data: summary } = useSWR(summaryKey, async () => {
    const [notifRes, bookingRes, txnRes] = await Promise.all([
      webApi.customer.getNotifications(token!, 1, 20),
      webApi.customer.getBookings(token!, 1, 10),
      webApi.customer.getTransactions(token!, 1, 10),
    ]);
    return {
      notifications: notifRes.unreadCount || 0,
      bookings: bookingRes.count ?? bookingRes.total ?? 0,
      transactions: txnRes.total || 0,
    };
  }, {
    revalidateOnFocus: false,
    revalidateOnReconnect: true,
    dedupingInterval: 5000,
    fallbackData: { notifications: 0, bookings: 0, transactions: 0 },
  });
  useEffect(() => {
    if (!summary) return;
    setNotificationCount(summary.notifications);
    setBookingCount(summary.bookings);
    setTransactionCount(summary.transactions);
  }, [summary]);

  // --- Layout ---
  // On lg+: three-column layout with sidebar
  // On <lg: full-width stacked sections with mobile sidebar drawer

  if (!token) {
    return (
      <div className="min-h-screen bg-[var(--zcanopy-surface)] flex flex-col items-center justify-center p-8">
        <h1 className="text-3xl font-semibold text-[var(--zcanopy-card-brown)] mb-4">
          Customer Portal
        </h1>
        <p className="text-base text-[var(--zcanopy-muted)]">
          Sign in to access your dashboard, booked properties, and transactions.
        </p>
        <form onSubmit={handleLogin} className="mt-6 max-w-sm w-full space-y-4">
          <div>
            <label className="block text-sm font-medium text-[var(--zcanopy-muted)]">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full rounded-xl border border-[var(--zcanopy-border)] bg-white px-4 py-3 shadow-sm outline-none transition focus:border-[var(--zcanopy-primary)] focus:ring-2 focus:ring-[var(--zcanopy-primary)]/30 dark:bg-[var(--zcanopy-surface)]"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[var(--zcanopy-muted)]">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full rounded-xl border border-[var(--zcanopy-border)] bg-white px-4 py-3 shadow-sm outline-none transition focus:border-[var(--zcanopy-primary)] focus:ring-2 focus:ring-[var(--zcanopy-primary)]/30 dark:bg-[var(--zcanopy-surface)]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl px-4 py-3 text-sm font-semibold tracking-wide text-white shadow-md transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            style={{ backgroundColor: 'var(--zcanopy-primary)' }}
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
          <div className="text-sm">
            <a href="/customer/signup" className="text-[var(--zcanopy-primary)] hover:underline">
              Register
            </a>
            <span className="mx-2">|</span>
            <a onClick={handleGoogleLogin} className="text-[var(--zcanopy-primary)] hover:underline">
              Sign in with Google
            </a>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--zcanopy-surface)]">
      {/* Mobile sidebar trigger (hidden on lg+) */}
      <MobileSidebarTrigger
        open={mobileMenuOpen}
        setOpen={() => setMobileMenuOpen((o) => !o)}
      />

      {/* Desktop sidebar */}
      <SidebarNav token={token} setActiveView={setActiveView} />

      <div className="lg:flex lg:flex-wrap lg:-gap-6 flex-col lg:items-start items-stretch max-w-7xl mx-auto px-3 pb-6">
        {/* Center workspace: hero + transactions */}
        <div
          className="lg:col-span-2 col-span-full space-y-6 lg:max-w-2xl mx-auto"
        >
          <HeroBanner />

          <PreviousTransactions token={token} />
        </div>

        {/* Right column: Booked Properties */}
        <div
          className="lg:col-span-1 col-span-full lg:order-2 order-1 space-y-4"
        >
          <BookedProperties token={token} />
        </div>
      </div>

      {/* Mobile: stacked single column (shown when menu open) */}
      {mobileMenuOpen && typeof window !== 'undefined' && (
        <div
          className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center"
        >
          <div
            className="bg-white rounded-2xl w-full max-w-md mx-4 p-6 shadow-2xl transform transition-transform"
            style={{ boxShadow: '0 10px 25px -5px rgb(0 0 0 / 0.1), 0 0 0 1px rgb(0 0 0 / 0.05)' }}
          >
            <div className="flex justify-between items-center mb-4">
              <div className="flex items-center gap-2">
                <User className="h-5 w-5 text-[var(--zcanopy-primary)]" />
                <div>
                  <p className="font-semibold text-[var(--zcanopy-card-brown)]">Welcome Back!</p>
                  <p className="text-sm text-[var(--zcanopy-muted)]">Customer Portal</p>
                </div>
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="text-[var(--zcanopy-muted)] hover:text-[var(--zcanopy-primary)]"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-5 w-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <nav className="space-y-3">
              <Link
                href="?view=dashboard"
                className="flex items-center gap-2 px-3 py-2 rounded-md text-[var(--zcanopy-card-brown)] hover:bg-[var(--zcanopy-accent-gold)]/10 transition-colors"
                style={{ fontWeight: activeView === 'dashboard' ? '500' : 'normal' }}
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4">
                  <path fill="currentColor" d="M3 12l2-2m0 0l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0L19 8l-2 2" />
                </svg>
                Dashboard
              </Link>
              <Link
                href="?view=bookings"
                className="flex items-center gap-2 px-3 py-2 rounded-md text-[var(--zcanopy-card-brown)] hover:bg-[var(--zcanopy-accent-gold)]/10 transition-colors"
                style={{ fontWeight: activeView === 'bookings' ? '500' : 'normal' }}
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4">
                  <path fill="currentColor" d="M3 4h18a2 2 0 012 2v12a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2zm2 12-6-6 6-6" />
                </svg>
                Booked Properties
              </Link>
              <Link
                href="?view=transactions"
                className="flex items-center gap-2 px-3 py-2 rounded-md text-[var(--zcanopy-card-brown)] hover:bg-[var(--zcanopy-accent-gold)]/10 transition-colors"
                style={{ fontWeight: activeView === 'transactions' ? '500' : 'normal' }}
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4">
                  <path fill="currentColor" d="M14 2H6a2 2 0 00-2 2v1a2 2 0 002 2h12a2 2 0 002-2V4a2 2 0 00-2-2zm4 8l3.5 3.5L19 14" />
                </svg>
                Transactions
              </Link>
              <Link
                href="?view=favorites"
                className="flex items-center gap-2 px-3 py-2 rounded-md text-[var(--zcanopy-card-brown)] hover:bg-[var(--zcanopy-accent-gold)]/10 transition-colors"
                style={{ fontWeight: activeView === 'favorites' ? '500' : 'normal' }}
              >
                <Heart className="h-4 w-4" />
                Saved
              </Link>
            </nav>
            <div className="mt-4 pt-4 border-t border-[var(--zcanopy-border)]">
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="w-full rounded-md px-3 py-2.5 text-sm font-medium text-[var(--zcanopy-card-brown)] hover:bg-[var(--zcanopy-accent-gold)]/10 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
