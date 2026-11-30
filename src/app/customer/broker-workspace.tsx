'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { webApi, uploadToSpaces } from '@/lib/api';
import { BROKER_HANDOFF_URL, BROKER_LOGIN_URL } from '@/lib/navigation';
import { CalendarCheck, Home, LogOut, Plus, RefreshCw, Wallet, ExternalLink, Pencil, Trash2 } from 'lucide-react';

type WorkspaceTab = 'overview' | 'listings' | 'bookings' | 'wallet';

const TABS: Array<{ id: WorkspaceTab; label: string; icon: typeof Home }> = [
  { id: 'overview', label: 'Overview', icon: Home },
  { id: 'listings', label: 'My Listings', icon: Home },
  { id: 'bookings', label: 'Broker Bookings', icon: CalendarCheck },
  { id: 'wallet', label: 'Wallet', icon: Wallet },
];

// Matches the Flutter broker property editor, with `sell` added so a listing
// can be categorised as a property for sale. The gateway normalises `sell`
// to the stored `sale` listing kind.
const PROPERTY_TYPES = [
  'Bungalow',
  'Townhouse',
  'Apartment',
  'Condominium',
  'Studio',
  'Single Room',
  'Double Room',
  'Self-contained',
  'Plot of Land',
  'Shop Unit',
  'sell',
];

const inputClass =
  'w-full rounded-xl border border-[var(--zcanopy-border)] bg-white px-4 py-2.5 text-sm shadow-sm outline-none transition focus:border-[var(--zcanopy-primary)] focus:ring-2 focus:ring-[var(--zcanopy-primary)]/30 dark:bg-[var(--zcanopy-surface)]';
const cardClass =
  'rounded-2xl border border-[var(--zcanopy-border)] bg-white p-5 shadow-sm dark:bg-[var(--zcanopy-surface)]';
const primaryButtonClass =
  'inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-md transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50';
const secondaryButtonClass =
  'inline-flex items-center gap-2 rounded-xl border border-[var(--zcanopy-border)] px-4 py-2.5 text-sm font-semibold transition-colors hover:bg-[var(--zcanopy-accent-gold)]/10';

function asArray<T = any>(value: unknown, keys: string[] = ['data', 'items']): T[] {
  if (Array.isArray(value)) return value as T[];
  if (!value || typeof value !== 'object') return [];
  const record = value as Record<string, unknown>;
  for (const key of keys) {
    if (Array.isArray(record[key])) return record[key] as T[];
  }
  return [];
}

function money(value: unknown): string {
  const numeric = Number(value || 0);
  return `UGX ${numeric.toLocaleString('en-UG')}`;
}

function firstImage(property: any): string {
  const raw = property?.imageUrl ?? property?.images ?? property?.mainImage ?? property?.image;
  if (Array.isArray(raw)) return String(raw[0] || '');
  return String(raw || '');
}

function propertyId(property: any): string {
  return String(property?.id ?? property?.propertyId ?? '');
}

function brokerHandoffUrl(): string {
  if (typeof window === 'undefined') return BROKER_LOGIN_URL;
  const handoffToken = window.localStorage.getItem('zcanopy_broker_handoff_token');
  return handoffToken
    ? `${BROKER_HANDOFF_URL}#handoff=${encodeURIComponent(handoffToken)}`
    : BROKER_LOGIN_URL;
}

function PropertyForm({
  brokerCode,
  token,
  property,
  onDone,
  onCancel,
}: {
  brokerCode: string;
  token: string;
  property?: any;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(String(property?.title ?? ''));
  const [description, setDescription] = useState(String(property?.description ?? ''));
  const initialPropertyType = String(property?.propertyType ?? 'Bungalow');
  const rawListingKind = String(property?.listingKind ?? 'rent').toLowerCase();
  const [propertyType, setPropertyType] = useState(initialPropertyType);
  const [listingKind, setListingKind] = useState(
    rawListingKind === 'sale' || rawListingKind === 'sell' ? 'sell' : 'rent',
  );
  const [location, setLocation] = useState(String(property?.location ?? ''));
  const [subCounty, setSubCounty] = useState(String(property?.subCounty ?? ''));
  const [district, setDistrict] = useState(String(property?.district ?? ''));
  const [price, setPrice] = useState(String(property?.price ?? ''));
  const [bookingFee, setBookingFee] = useState(String(property?.brokerBookingFee ?? ''));
  const [images, setImages] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (!title.trim() || !location.trim() || Number(price) <= 0) {
      setError('Add a title, location and price.');
      return;
    }
    setBusy(true);
    try {
      if (property) {
        await webApi.broker.updateProperty(token, propertyId(property), {
          title: title.trim(),
          description: description.trim(),
          propertyType,
          listingKind,
          location: location.trim(),
          subCounty: subCounty.trim(),
          district: district.trim(),
          price: Number(price),
          brokerBookingFee: bookingFee ? Number(bookingFee) : undefined,
        });
      } else {
        const imageUrls = await Promise.all(images.map((file) => uploadToSpaces(file, 'properties')));
        await webApi.broker.createProperty(token, {
          brokersUniqueCode: brokerCode,
          title: title.trim(),
          description: description.trim(),
          propertyType,
          listingKind,
          bedrooms: undefined,
          bathrooms: undefined,
          location: location.trim(),
          subCounty: subCounty.trim() || undefined,
          district: district.trim() || undefined,
          price: Number(price),
          brokerBookingFee: bookingFee ? Number(bookingFee) : undefined,
          imageUrl: imageUrls,
          videoUrl: [],
        });
      }
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the property.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className={`${cardClass} mt-4`}>
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-base font-semibold" style={{ color: 'var(--zcanopy-card-brown)' }}>
          {property ? 'Edit property' : 'Add a property'}
        </h3>
        <button type="button" onClick={onCancel} className="text-xs font-semibold" style={{ color: 'var(--zcanopy-muted)' }}>
          Cancel
        </button>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="sm:col-span-2">
          <span className="mb-1 block text-xs font-medium" style={{ color: 'var(--zcanopy-muted)' }}>Title</span>
          <input className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label className="sm:col-span-2">
          <span className="mb-1 block text-xs font-medium" style={{ color: 'var(--zcanopy-muted)' }}>Description</span>
          <textarea className={inputClass} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
        </label>
        <label>
          <span className="mb-1 block text-xs font-medium" style={{ color: 'var(--zcanopy-muted)' }}>Property type</span>
          <select className={inputClass} value={propertyType} onChange={(e) => setPropertyType(e.target.value)}>
            {!PROPERTY_TYPES.includes(propertyType) && <option value={propertyType}>{propertyType}</option>}
            {PROPERTY_TYPES.map((type) => (
              <option key={type} value={type}>{type === 'sell' ? 'Sell' : type}</option>
            ))}
          </select>
        </label>
        <label>
          <span className="mb-1 block text-xs font-medium" style={{ color: 'var(--zcanopy-muted)' }}>Listing kind</span>
          <select className={inputClass} value={listingKind} onChange={(e) => setListingKind(e.target.value)}>
            <option value="rent">For rent</option>
            <option value="sell">Sell / For sale</option>
          </select>
        </label>
        <label className="sm:col-span-2">
          <span className="mb-1 block text-xs font-medium" style={{ color: 'var(--zcanopy-muted)' }}>Location</span>
          <input className={inputClass} value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Village, parish or town" />
        </label>
        <label>
          <span className="mb-1 block text-xs font-medium" style={{ color: 'var(--zcanopy-muted)' }}>Sub-county</span>
          <input className={inputClass} value={subCounty} onChange={(e) => setSubCounty(e.target.value)} />
        </label>
        <label>
          <span className="mb-1 block text-xs font-medium" style={{ color: 'var(--zcanopy-muted)' }}>District</span>
          <input className={inputClass} value={district} onChange={(e) => setDistrict(e.target.value)} />
        </label>
        <label>
          <span className="mb-1 block text-xs font-medium" style={{ color: 'var(--zcanopy-muted)' }}>Price (UGX)</span>
          <input type="number" min="0" className={inputClass} value={price} onChange={(e) => setPrice(e.target.value)} />
        </label>
        <label>
          <span className="mb-1 block text-xs font-medium" style={{ color: 'var(--zcanopy-muted)' }}>Booking / inspection fee (UGX)</span>
          <input type="number" min="0" className={inputClass} value={bookingFee} onChange={(e) => setBookingFee(e.target.value)} />
        </label>
        {!property && (
          <label className="sm:col-span-2">
            <span className="mb-1 block text-xs font-medium" style={{ color: 'var(--zcanopy-muted)' }}>Photos</span>
            <input type="file" accept="image/*" multiple onChange={(e) => setImages(Array.from(e.target.files || []))} className={inputClass} />
          </label>
        )}
      </div>
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      <button type="submit" disabled={busy} className={`${primaryButtonClass} mt-4`} style={{ backgroundColor: 'var(--zcanopy-primary)' }}>
        {busy ? 'Saving...' : property ? 'Save changes' : 'Create property'}
      </button>
    </form>
  );
}

export default function BrokerWorkspace() {
  const [brokerToken, setBrokerToken] = useState<string | null>(null);
  const [brokerCode, setBrokerCode] = useState('');
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [dashboard, setDashboard] = useState<any>(null);
  const [properties, setProperties] = useState<any[]>([]);
  const [bookings, setBookings] = useState<any[]>([]);
  const [wallet, setWallet] = useState<any>(null);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [editingProperty, setEditingProperty] = useState<any | null | undefined>(undefined);
  const [signInEmail, setSignInEmail] = useState('');
  const [signInPassword, setSignInPassword] = useState('');
  const [signingIn, setSigningIn] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawPhone, setWithdrawPhone] = useState('');
  const [withdrawProvider, setWithdrawProvider] = useState<'MTN' | 'AIRTEL'>('MTN');
  const [withdrawOtp, setWithdrawOtp] = useState('');
  const [withdrawBusy, setWithdrawBusy] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    setBrokerToken(window.localStorage.getItem('zcanopy_broker_token'));
    setBrokerCode(window.localStorage.getItem('zcanopy_broker_code') || '');
    setWithdrawPhone(window.localStorage.getItem('zcanopy_broker_phone') || '');
  }, []);

  const load = useCallback(async () => {
    if (!brokerToken) return;
    setLoading(true);
    setMessage('');
    try {
      const [dashboardResult, propertiesResult, bookingsResult, walletResult, transactionsResult] =
        await Promise.allSettled([
          webApi.broker.dashboard(brokerToken),
          webApi.broker.me(brokerToken).then((me) => {
            const code = me?.broker?.brokerCode || me?.brokerCode;
            if (code) {
              window.localStorage.setItem('zcanopy_broker_code', String(code));
              setBrokerCode(String(code));
            }
            return me;
          }),
          webApi.broker.bookings(brokerToken),
          webApi.broker.wallet(brokerToken),
          webApi.broker.walletTransactions(brokerToken),
        ]);

      if (dashboardResult.status === 'fulfilled') {
        setDashboard(dashboardResult.value?.dashboard ?? dashboardResult.value);
      } else if (dashboardResult.reason?.status === 401) {
        setMessage('Your broker session has expired. Sign in again or use the secure dashboard handoff.');
      }
      if (propertiesResult.status === 'fulfilled') {
        const code = (propertiesResult.value as any)?.brokerCode || brokerCode;
        if (code) {
          const listResult = await webApi.broker.properties(brokerToken, String(code));
          setProperties(asArray(listResult, ['properties', 'data', 'items']));
        }
      }
      if (bookingsResult.status === 'fulfilled') {
        setBookings(asArray(bookingsResult.value, ['bookings', 'data', 'items']));
      }
      if (walletResult.status === 'fulfilled') {
        setWallet(walletResult.value?.wallet ?? walletResult.value);
      }
      if (transactionsResult.status === 'fulfilled') {
        setTransactions(asArray(transactionsResult.value, ['transactions', 'data', 'items']));
      }
    } finally {
      setLoading(false);
    }
  }, [brokerToken, brokerCode]);

  useEffect(() => {
    if (brokerToken) void load();
  }, [brokerToken, load]);

  const dashboardData = dashboard?.dashboard ?? dashboard ?? {};
  const limits = dashboardData?.limits ?? {};
  const tier = dashboardData?.subscriptionTier ?? dashboardData?.tier ?? 'Starter';
  const balance = wallet?.balance ?? 0;
  const heldBalance = wallet?.heldBalance ?? 0;

  const signIn = async (event: React.FormEvent) => {
    event.preventDefault();
    setSigningIn(true);
    setMessage('');
    try {
      const response = await webApi.broker.emailLogin({ email: signInEmail, password: signInPassword });
      const token = response.token;
      if (!token) throw new Error('Broker sign-in did not return a session.');
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('zcanopy_broker_token', token);
        if (response.brokerCode) window.localStorage.setItem('zcanopy_broker_code', response.brokerCode);
        if (response.email) window.localStorage.setItem('zcanopy_broker_email', response.email);
      }
      setBrokerToken(token);
      setBrokerCode(response.brokerCode || '');
      setSignInEmail('');
      setSignInPassword('');
      setMessage('Broker session started. Your customer session remains signed in.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not sign in as a broker.');
    } finally {
      setSigningIn(false);
    }
  };

  const signOut = () => {
    if (typeof window !== 'undefined') {
      [
        'zcanopy_broker_token',
        'zcanopy_broker_code',
        'zcanopy_broker_session_token',
        'zcanopy_broker_handoff_token',
        'zcanopy_broker_email',
        'zcanopy_broker_phone',
        'zcanopy_broker_brand_name',
        'zcanopy_broker_upgraded',
      ].forEach((key) => window.localStorage.removeItem(key));
    }
    setBrokerToken(null);
    setBrokerCode('');
    setDashboard(null);
    setProperties([]);
    setBookings([]);
    setWallet(null);
    setTransactions([]);
    setMessage('Broker session ended. You are still signed in as a customer.');
  };

  const toggleAvailability = async (property: any) => {
    if (!brokerToken) return;
    const id = propertyId(property);
    if (!id) return;
    const next = property.isAvailable === false;
    try {
      await webApi.broker.setAvailability(brokerToken, id, next);
      setProperties((current) => current.map((item) => (propertyId(item) === id ? { ...item, isAvailable: next } : item)));
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not update availability.');
    }
  };

  const removeProperty = async (property: any) => {
    if (!brokerToken) return;
    const id = propertyId(property);
    if (!id || !window.confirm('Delete this property listing?')) return;
    try {
      await webApi.broker.deleteProperty(brokerToken, id);
      setProperties((current) => current.filter((item) => propertyId(item) !== id));
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not delete the property.');
    }
  };

  const requestOtp = async () => {
    if (!brokerToken) return;
    setWithdrawBusy(true);
    setMessage('');
    try {
      const response = await webApi.broker.requestWithdrawalOtp(brokerToken);
      setMessage(response.message || 'OTP requested. Enter it to withdraw.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not request the withdrawal OTP.');
    } finally {
      setWithdrawBusy(false);
    }
  };

  const withdraw = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!brokerToken) return;
    setWithdrawBusy(true);
    setMessage('');
    try {
      const response = await webApi.broker.withdraw(brokerToken, {
        amount: Number(withdrawAmount),
        phoneNumber: withdrawPhone.trim(),
        provider: withdrawProvider,
        otp: withdrawOtp.trim() || undefined,
      });
      setMessage(response.message || 'Withdrawal requested.');
      setWithdrawAmount('');
      setWithdrawOtp('');
      await load();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not withdraw funds.');
    } finally {
      setWithdrawBusy(false);
    }
  };

  const tabContent = useMemo(() => {
    if (activeTab === 'listings') {
      return (
        <div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold" style={{ color: 'var(--zcanopy-card-brown)' }}>My Listings</h3>
              <p className="mt-1 text-sm" style={{ color: 'var(--zcanopy-muted)' }}>
                {properties.length}{limits?.maxProperties ? ` / ${limits.maxProperties}` : ''} properties listed.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEditingProperty(null)}
              className={primaryButtonClass}
              style={{ backgroundColor: 'var(--zcanopy-primary)' }}
            >
              <Plus className="h-4 w-4" /> Add property
            </button>
          </div>
          {editingProperty !== undefined && (
            <PropertyForm
              brokerCode={brokerCode}
              token={brokerToken || ''}
              property={editingProperty || undefined}
              onCancel={() => setEditingProperty(undefined)}
              onDone={() => { setEditingProperty(undefined); void load(); }}
            />
          )}
          <div className="mt-4 space-y-3">
            {properties.length === 0 && (
              <div className={cardClass}>
                <p className="text-sm" style={{ color: 'var(--zcanopy-muted)' }}>
                  No properties yet. Add your first listing to start receiving bookings.
                </p>
              </div>
            )}
            {properties.map((property) => {
              const id = propertyId(property);
              const available = property.isAvailable !== false;
              return (
                <div key={id || String(property.title)} className={cardClass}>
                  <div className="flex flex-wrap items-center gap-4">
                    {firstImage(property) ? (
                      <img src={firstImage(property)} alt="" width={80} height={80} className="h-20 w-20 rounded-xl object-cover" />
                    ) : (
                      <span className="flex h-20 w-20 items-center justify-center rounded-xl" style={{ backgroundColor: 'var(--zcanopy-accent-gold)' }}>
                        <Home className="h-6 w-6" style={{ color: 'var(--zcanopy-card-brown)' }} />
                      </span>
                    )}
                    <div className="min-w-[180px] flex-1">
                      <p className="font-semibold" style={{ color: 'var(--zcanopy-card-brown)' }}>{property.title || 'Untitled property'}</p>
                      <p className="mt-1 text-xs" style={{ color: 'var(--zcanopy-muted)' }}>{property.location || 'Location not set'}</p>
                      <p className="mt-1 text-xs" style={{ color: 'var(--zcanopy-muted)' }}>
                        {['sale', 'sell'].includes(String(property.listingKind || '').toLowerCase()) ? 'Sell' : 'Rent'}
                        {property.propertyType ? ` · ${property.propertyType}` : ''}
                      </p>
                      <p className="mt-2 text-sm font-bold" style={{ color: 'var(--zcanopy-primary)' }}>{money(property.price ?? property.amount)}</p>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <button
                        type="button"
                        onClick={() => toggleAvailability(property)}
                        className="rounded-full px-3 py-1 text-xs font-semibold"
                        style={{
                          backgroundColor: available ? 'rgba(34, 139, 87, 0.12)' : 'var(--zcanopy-accent-gold)',
                          color: available ? '#217346' : 'var(--zcanopy-card-brown)',
                        }}
                      >
                        {available ? 'Live' : 'Hidden'}
                      </button>
                      <div className="flex gap-1">
                        <button type="button" onClick={() => setEditingProperty(property)} className="rounded-lg p-2 hover:bg-[var(--zcanopy-accent-gold)]/10" title="Edit property">
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button type="button" onClick={() => removeProperty(property)} className="rounded-lg p-2 text-red-600 hover:bg-red-50" title="Delete property">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    if (activeTab === 'bookings') {
      return (
        <div>
          <h3 className="text-lg font-semibold" style={{ color: 'var(--zcanopy-card-brown)' }}>Broker Bookings</h3>
          <div className="mt-4 space-y-3">
            {bookings.length === 0 && (
              <div className={cardClass}><p className="text-sm" style={{ color: 'var(--zcanopy-muted)' }}>No bookings yet.</p></div>
            )}
            {bookings.map((booking, index) => (
              <div key={String(booking.bookingCode ?? booking.id ?? index)} className={cardClass}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold" style={{ color: 'var(--zcanopy-card-brown)' }}>
                      {booking.propertyTitle ?? booking.propertyName ?? 'Property'}
                    </p>
                    <p className="mt-1 text-xs" style={{ color: 'var(--zcanopy-muted)' }}>
                      {booking.customerName ?? booking.customerPhone ?? 'Client'} · {String(booking.date ?? '')}
                    </p>
                  </div>
                  <span className="rounded-full px-3 py-1 text-xs font-semibold" style={{ backgroundColor: 'var(--zcanopy-accent-gold)', color: 'var(--zcanopy-card-brown)' }}>
                    {String(booking.status ?? 'pending')}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap gap-4 text-sm">
                  <span className="font-bold" style={{ color: 'var(--zcanopy-card-brown)' }}>{money(booking.amount)}</span>
                  {booking.escrowAmount != null && (
                    <span style={{ color: 'var(--zcanopy-primary)' }}>
                      {booking.fundsReleased ? 'Released' : 'Escrow'}: {money(booking.escrowAmount)}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (activeTab === 'wallet') {
      return (
        <div>
          <h3 className="text-lg font-semibold" style={{ color: 'var(--zcanopy-card-brown)' }}>Broker Wallet</h3>
          <div className="mt-4 rounded-2xl p-6 text-white" style={{ backgroundColor: 'var(--zcanopy-card-brown)' }}>
            <p className="text-xs uppercase tracking-wide opacity-80">Available to withdraw</p>
            <p className="mt-2 text-2xl font-bold">{money(balance)}</p>
            <p className="mt-3 text-sm">Held in escrow: {money(heldBalance)}</p>
          </div>

          <form onSubmit={withdraw} className={`${cardClass} mt-4`}>
            <h4 className="text-base font-semibold" style={{ color: 'var(--zcanopy-card-brown)' }}>Withdraw to mobile money</h4>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label>
                <span className="mb-1 block text-xs font-medium" style={{ color: 'var(--zcanopy-muted)' }}>Amount</span>
                <input type="number" min="0" className={inputClass} value={withdrawAmount} onChange={(e) => setWithdrawAmount(e.target.value)} />
              </label>
              <label>
                <span className="mb-1 block text-xs font-medium" style={{ color: 'var(--zcanopy-muted)' }}>Phone number</span>
                <input type="tel" className={inputClass} value={withdrawPhone} onChange={(e) => setWithdrawPhone(e.target.value)} placeholder="+256..." />
              </label>
              <label>
                <span className="mb-1 block text-xs font-medium" style={{ color: 'var(--zcanopy-muted)' }}>Provider</span>
                <select className={inputClass} value={withdrawProvider} onChange={(e) => setWithdrawProvider(e.target.value as 'MTN' | 'AIRTEL')}>
                  <option value="MTN">MTN MoMo</option>
                  <option value="AIRTEL">Airtel Money</option>
                </select>
              </label>
              <label>
                <span className="mb-1 block text-xs font-medium" style={{ color: 'var(--zcanopy-muted)' }}>OTP</span>
                <input className={inputClass} value={withdrawOtp} onChange={(e) => setWithdrawOtp(e.target.value)} />
              </label>
            </div>
            <div className="mt-4 flex flex-wrap gap-3">
              <button type="button" onClick={requestOtp} disabled={withdrawBusy} className={secondaryButtonClass} style={{ color: 'var(--zcanopy-card-brown)' }}>
                Request OTP
              </button>
              <button type="submit" disabled={withdrawBusy} className={primaryButtonClass} style={{ backgroundColor: 'var(--zcanopy-primary)' }}>
                Withdraw
              </button>
            </div>
          </form>

          <div className="mt-6">
            <h4 className="text-base font-semibold" style={{ color: 'var(--zcanopy-card-brown)' }}>Recent transactions</h4>
            <div className="mt-3 space-y-2">
              {transactions.length === 0 && (
                <div className={cardClass}><p className="text-sm" style={{ color: 'var(--zcanopy-muted)' }}>No transactions yet.</p></div>
              )}
              {transactions.map((transaction, index) => (
                <div key={String(transaction.id ?? transaction.transactionCode ?? index)} className={cardClass}>
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold" style={{ color: 'var(--zcanopy-card-brown)' }}>
                        {transaction.transactionCode ?? transaction.referenceNumber ?? 'Transaction'}
                      </p>
                      <p className="mt-1 text-xs" style={{ color: 'var(--zcanopy-muted)' }}>
                        {transaction.paymentStatus ?? transaction.status ?? 'completed'}
                      </p>
                    </div>
                    <p className="text-sm font-bold">{money(transaction.amount)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      );
    }

    return (
      <div>
        <div className="rounded-2xl p-6 text-white" style={{ backgroundColor: 'var(--zcanopy-card-brown)' }}>
          <p className="text-xs uppercase tracking-wide" style={{ color: 'var(--zcanopy-accent-gold)' }}>{tier} plan</p>
          <p className="mt-2 text-xl font-semibold">
            {properties.length}{limits?.maxProperties ? ` / ${limits.maxProperties}` : ''} properties listed
          </p>
          <p className="mt-2 text-sm opacity-90">Broker code: {brokerCode || 'not set'}</p>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className={cardClass}>
            <p className="text-2xl font-bold" style={{ color: 'var(--zcanopy-primary)' }}>{bookings.length}</p>
            <p className="mt-1 text-xs" style={{ color: 'var(--zcanopy-muted)' }}>Broker bookings</p>
          </div>
          <div className={cardClass}>
            <p className="text-2xl font-bold" style={{ color: 'var(--zcanopy-primary)' }}>{money(balance)}</p>
            <p className="mt-1 text-xs" style={{ color: 'var(--zcanopy-muted)' }}>Available balance</p>
          </div>
          <div className={cardClass}>
            <p className="text-2xl font-bold" style={{ color: 'var(--zcanopy-primary)' }}>{money(heldBalance)}</p>
            <p className="mt-1 text-xs" style={{ color: 'var(--zcanopy-muted)' }}>Held in escrow</p>
          </div>
        </div>
        <div className={`${cardClass} mt-4`}>
          <p className="text-sm" style={{ color: 'var(--zcanopy-muted)' }}>
            Every booking fee starts a countdown that automatically reverses the amount to the customer's mobile money number.
            You only need to contact ZCanopy if the countdown ends and the money has not returned.
          </p>
          <a href={brokerHandoffUrl()} className={`${secondaryButtonClass} mt-4`} style={{ color: 'var(--zcanopy-card-brown)' }}>
            Open full Broker Dashboard <ExternalLink className="h-4 w-4" />
          </a>
        </div>
      </div>
    );
  }, [activeTab, properties, bookings, wallet, transactions, brokerToken, brokerCode, editingProperty, limits, tier, balance, heldBalance, load]);

  if (!brokerToken) {
    return (
      <div className="min-h-[500px]">
        <h2 className="text-2xl font-bold" style={{ color: 'var(--zcanopy-card-brown)' }}>Broker Workspace</h2>
        <p className="mt-2 text-sm" style={{ color: 'var(--zcanopy-muted)' }}>
          Manage your broker listings, bookings and wallet without leaving the customer portal.
        </p>
        <div className={`mt-6 max-w-xl ${cardClass}`}>
          <h3 className="text-lg font-semibold" style={{ color: 'var(--zcanopy-card-brown)' }}>Broker sign in</h3>
          <p className="mt-1 text-sm" style={{ color: 'var(--zcanopy-muted)' }}>
            Use your broker email and password. If you upgraded without setting a password, use the secure dashboard handoff instead.
          </p>
          <form onSubmit={signIn} className="mt-4 space-y-3">
            <label className="block">
              <span className="mb-1 block text-xs font-medium" style={{ color: 'var(--zcanopy-muted)' }}>Email</span>
              <input type="email" required className={inputClass} value={signInEmail} onChange={(e) => setSignInEmail(e.target.value)} />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium" style={{ color: 'var(--zcanopy-muted)' }}>Password</span>
              <input type="password" required className={inputClass} value={signInPassword} onChange={(e) => setSignInPassword(e.target.value)} />
            </label>
            <button type="submit" disabled={signingIn} className={primaryButtonClass} style={{ backgroundColor: 'var(--zcanopy-primary)' }}>
              {signingIn ? 'Signing in...' : 'Sign in as broker'}
            </button>
          </form>
          <div className="mt-4 flex flex-wrap gap-3">
            <a href={brokerHandoffUrl()} className={secondaryButtonClass} style={{ color: 'var(--zcanopy-card-brown)' }}>
              Secure dashboard handoff
            </a>
            <a href={BROKER_LOGIN_URL} className={secondaryButtonClass} style={{ color: 'var(--zcanopy-card-brown)' }}>
              Broker sign in page
            </a>
          </div>
          {message && <p className="mt-4 text-sm text-red-600">{message}</p>}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[500px]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold" style={{ color: 'var(--zcanopy-card-brown)' }}>Broker Workspace</h2>
          <p className="mt-2 text-sm" style={{ color: 'var(--zcanopy-muted)' }}>
            Manage listings, bookings and payouts. Your customer session stays signed in.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => void load()} disabled={loading} className={secondaryButtonClass} style={{ color: 'var(--zcanopy-card-brown)' }}>
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
          <button type="button" onClick={signOut} className={secondaryButtonClass} style={{ color: 'var(--zcanopy-card-brown)' }}>
            <LogOut className="h-4 w-4" /> Broker sign out
          </button>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors"
            style={{
              backgroundColor: activeTab === id ? 'var(--zcanopy-primary)' : 'transparent',
              color: activeTab === id ? '#fff' : 'var(--zcanopy-card-brown)',
              border: `1px solid ${activeTab === id ? 'var(--zcanopy-primary)' : 'var(--zcanopy-border)'}`,
            }}
          >
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>

      {loading && <p className="mt-4 text-sm" style={{ color: 'var(--zcanopy-muted)' }}>Loading broker data...</p>}
      {message && !loading && <p className="mt-4 text-sm text-red-600">{message}</p>}
      <div className="mt-4">{tabContent}</div>
    </div>
  );
}
