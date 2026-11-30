'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import useSWR from 'swr';
import { webApi, uploadToSpaces } from '@/lib/api';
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
  token?: string;
  handoffToken?: string;
}

const STEPS = ['Your details', 'Business areas', 'Verify', 'KYC', 'Plan'] as const;

const HOW_IT_WORKS = [
  {
    title: 'Keep your current account',
    body: 'We use your ZCanopy details. No new customer account and no second sign-in.',
  },
  {
    title: 'Add broker details',
    body: 'Tell us your business name, operating areas and verification document.',
  },
  {
    title: 'Review and confirm',
    body: 'Check your contact details and choose how you want to grow.',
  },
  {
    title: 'Start listing',
    body: 'Manage properties, bookings and wallet withdrawals from the customer portal.',
  },
];

const PLANS = [
  { name: 'Free', price: 'UGX 0', body: 'Essential broker tools while you get started.' },
  { name: 'Growth', price: 'Monthly', body: 'More listings, promoted placements and booking insights.' },
  { name: 'Pro', price: 'Monthly', body: 'Maximum listings, priority visibility and advanced reporting.' },
];

const inputClass =
  'w-full rounded-xl border border-[var(--zcanopy-border)] bg-white px-4 py-3 text-sm shadow-sm outline-none transition focus:border-[var(--zcanopy-primary)] focus:ring-2 focus:ring-[var(--zcanopy-primary)]/30 dark:bg-[var(--zcanopy-surface)]';
const cardClass =
  'rounded-2xl border border-[var(--zcanopy-border)] bg-white p-6 shadow-sm dark:bg-[var(--zcanopy-surface)]';
const buttonClass =
  'rounded-xl px-5 py-3 text-sm font-semibold tracking-wide text-white shadow-md transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50';
const secondaryButtonClass =
  'rounded-xl border border-[var(--zcanopy-border)] px-5 py-3 text-sm font-semibold transition-colors hover:bg-[var(--zcanopy-accent-gold)]/10';

async function fetchProfile(key: [string, string]) {
  return webApi.customer.getProfile(key[1]);
}

function readProfile(data: unknown): CustomerProfile | null {
  if (!data || typeof data !== 'object') return null;
  const raw = data as { customer?: CustomerProfile } & CustomerProfile;
  return raw.customer ?? raw;
}

function storeIfPresent(key: string, value?: string | null) {
  if (typeof window === 'undefined' || !value) return;
  window.localStorage.setItem(key, value);
}

export default function CustomerBrokerUpgradeContent({ token }: CustomerBrokerUpgradeContentProps) {
  const [showOverview, setShowOverview] = useState(true);
  const [step, setStep] = useState(0);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [areaInput, setAreaInput] = useState('');
  const [areas, setAreas] = useState<string[]>([]);
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [brandName, setBrandName] = useState('');
  const [emailCode, setEmailCode] = useState('');
  const [phoneCode, setPhoneCode] = useState('');
  const [documentType, setDocumentType] = useState('National ID');
  const [idNumber, setIdNumber] = useState('');
  const [idFiles, setIdFiles] = useState<File[]>([]);
  const [selectedTier, setSelectedTier] = useState('Free');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [result, setResult] = useState<UpgradeResult | null>(null);

  const { data } = useSWR(token ? ['customer-upgrade-profile', token] : null, fetchProfile, {
    revalidateOnFocus: false,
    dedupingInterval: 5000,
  });

  const profile = readProfile(data);
  const prefilledName = [profile?.firstName, profile?.lastName].filter(Boolean).join(' ').trim() ||
    profile?.name || profile?.username || '';

  useEffect(() => {
    setFullName((current) => current || prefilledName);
    setEmail((current) => current || profile?.email || '');
    setPhoneNumber((current) => current || profile?.phoneNumber || '');
  }, [prefilledName, profile?.email, profile?.phoneNumber]);

  const addArea = () => {
    const value = areaInput.trim();
    if (!value) return;
    setAreas((current) => (current.includes(value) ? current : [...current, value]));
    setAreaInput('');
  };

  const validateStep = () => {
    if (step === 0) {
      if (!fullName.trim() || !email.includes('@') || phoneNumber.trim().length < 9) {
        throw new Error('Add your name, a valid email and phone number.');
      }
      return;
    }
    if (step === 1) {
      if (areas.length === 0 || !brandName.trim()) {
        throw new Error('Add at least one operating area and your business name.');
      }
      return;
    }
    if (step === 2) {
      if (emailCode.trim().length < 4 || phoneCode.trim().length < 4) {
        throw new Error('Enter both confirmation codes to continue.');
      }
      return;
    }
    if (step === 3) {
      if (idNumber.trim().length < 5 || idFiles.length === 0) {
        throw new Error('Add your document number and at least one document photo.');
      }
    }
  };

  const handleContinue = async () => {
    setError('');
    setNotice('');
    try {
      validateStep();
      if (step < 4) {
        setStep(step + 1);
        setNotice(
          step === 0
            ? 'Details confirmed. Your customer account stays signed in.'
            : step === 1
              ? 'Broker profile details ready for review.'
              : step === 2
                ? 'Contacts confirmed. Add your KYC details.'
                : 'KYC details ready. Review your plan.',
        );
        return;
      }
      if (!token) throw new Error('Please sign in to your customer account first.');

      setBusy(true);
      setNotice('Uploading verification documents...');
      const idFrontUrl = idFiles[0] ? await uploadToSpaces(idFiles[0], 'verification') : undefined;
      const idBackUrl = idFiles[1] ? await uploadToSpaces(idFiles[1], 'verification') : undefined;

      const response = await webApi.customer.brokerUpgrade(token, {
        fullName: fullName.trim(),
        email: email.trim(),
        phoneNumber: phoneNumber.trim(),
        brokerBrandName: brandName.trim(),
        idFrontUrl,
        idBackUrl,
        // The mobile wizard labels this as a registration number; the backend
        // stores it as the broker's legal name.
        legalName: registrationNumber.trim() || undefined,
        idNumber: idNumber.trim(),
      });

      if (!response.success) {
        throw new Error(response.message || 'We could not create your broker account.');
      }

      const code = response.brokerCode || response.broker?.brokerCode;
      storeIfPresent('zcanopy_broker_code', code);
      // `token` is the 7-day web broker token used by /brokers/* endpoints.
      storeIfPresent('zcanopy_broker_token', response.token || response.accessToken);
      storeIfPresent('zcanopy_broker_session_token', response.sessionToken);
      storeIfPresent('zcanopy_broker_handoff_token', response.handoffToken);
      storeIfPresent('zcanopy_broker_brand_name', brandName.trim());
      storeIfPresent('zcanopy_broker_phone', phoneNumber.trim());
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('zcanopy_broker_upgraded', 'true');
      }
      setResult(response);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'We could not continue the broker upgrade.');
    } finally {
      setBusy(false);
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
      (typeof window !== 'undefined' ? window.localStorage.getItem('zcanopy_broker_handoff_token') : null);
    const brokerDashboardUrl = handoffToken
      ? `${BROKER_HANDOFF_URL}#handoff=${encodeURIComponent(handoffToken)}`
      : BROKER_LOGIN_URL;

    return (
      <div className="min-h-[500px]">
        <h2 className="text-2xl font-bold" style={{ color: 'var(--zcanopy-card-brown)' }}>
          {result.alreadyUpgraded ? 'You are already a broker' : 'Broker account created'}
        </h2>
        <div className={`mt-6 ${cardClass}`}>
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
            Your customer session stays signed in. You can manage broker tools here without leaving the customer portal.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/customer?view=broker-workspace" className={buttonClass} style={{ backgroundColor: 'var(--zcanopy-primary)' }}>
              Open Broker Workspace
            </Link>
            <a href={brokerDashboardUrl} className={secondaryButtonClass} style={{ color: 'var(--zcanopy-card-brown)' }}>
              Open Broker Dashboard
            </a>
            <Link href={BROKER_LOGIN_URL} className={secondaryButtonClass} style={{ color: 'var(--zcanopy-card-brown)' }}>
              Broker sign in
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (showOverview) {
    return (
      <div className="min-h-[500px]">
        <h2 className="text-2xl font-bold" style={{ color: 'var(--zcanopy-card-brown)' }}>
          Upgrade to broker
        </h2>
        <p className="mt-2 text-sm" style={{ color: 'var(--zcanopy-muted)' }}>
          A guided upgrade that keeps your current account, details and activity.
        </p>

        <div className={`mt-6 ${cardClass}`}>
          <h3 className="text-lg font-semibold" style={{ color: 'var(--zcanopy-card-brown)' }}>How it works</h3>
          <div className="mt-5 space-y-5">
            {HOW_IT_WORKS.map((item, index) => (
              <div key={item.title} className="flex gap-3">
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-sm font-bold"
                  style={{ backgroundColor: 'var(--zcanopy-accent-gold)', color: 'var(--zcanopy-card-brown)' }}
                >
                  {index + 1}
                </span>
                <div>
                  <p className="text-sm font-semibold" style={{ color: 'var(--zcanopy-card-brown)' }}>{item.title}</p>
                  <p className="mt-1 text-sm" style={{ color: 'var(--zcanopy-muted)' }}>{item.body}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setShowOverview(false)}
              className={buttonClass}
              style={{ backgroundColor: 'var(--zcanopy-primary)' }}
            >
              Start broker upgrade
            </button>
            <Link href="/customer?view=broker-workspace" className={secondaryButtonClass} style={{ color: 'var(--zcanopy-card-brown)' }}>
              Already a broker? Sign in
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[500px]">
      <h2 className="text-2xl font-bold" style={{ color: 'var(--zcanopy-card-brown)' }}>Sell on ZCanopy</h2>
      <p className="mt-2 text-sm" style={{ color: 'var(--zcanopy-muted)' }}>
        Join as a broker to list properties, manage bookings and get paid securely.
      </p>

      <div className="mt-5 flex gap-1.5" aria-label="Upgrade progress">
        {STEPS.map((label, index) => (
          <span
            key={label}
            className="h-1 flex-1 rounded-full"
            style={{
              backgroundColor: index <= step ? 'var(--zcanopy-primary)' : 'var(--zcanopy-border)',
            }}
          />
        ))}
      </div>
      <p className="mt-2 text-xs font-semibold" style={{ color: 'var(--zcanopy-primary)' }}>
        Step {step + 1} of {STEPS.length} · {STEPS[step]}
      </p>

      <div className={`mt-4 ${cardClass}`}>
        {step === 0 && (
          <div className="space-y-4">
            <h3 className="text-lg font-semibold" style={{ color: 'var(--zcanopy-card-brown)' }}>Tell us about you</h3>
            <p className="text-sm" style={{ color: 'var(--zcanopy-muted)' }}>
              We use the details on your customer account. You can correct them before continuing.
            </p>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium" style={{ color: 'var(--zcanopy-muted)' }}>Full name</span>
              <input className={inputClass} value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium" style={{ color: 'var(--zcanopy-muted)' }}>Email address</span>
              <input type="email" className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium" style={{ color: 'var(--zcanopy-muted)' }}>Phone number</span>
              <input type="tel" className={inputClass} value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} placeholder="+256..." />
            </label>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <h3 className="text-lg font-semibold" style={{ color: 'var(--zcanopy-card-brown)' }}>Where do you operate?</h3>
            <p className="text-sm" style={{ color: 'var(--zcanopy-muted)' }}>
              Add the locations you cover. Buyers use listing locations to find properties.
            </p>
            <div className="flex gap-2">
              <input
                className={inputClass}
                value={areaInput}
                onChange={(e) => setAreaInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addArea();
                  }
                }}
                placeholder="Area or location"
              />
              <button
                type="button"
                onClick={addArea}
                className="rounded-xl px-4 text-sm font-semibold text-white"
                style={{ backgroundColor: 'var(--zcanopy-primary)' }}
              >
                Add
              </button>
            </div>
            {areas.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {areas.map((area) => (
                  <button
                    key={area}
                    type="button"
                    onClick={() => setAreas((current) => current.filter((item) => item !== area))}
                    className="rounded-full px-3 py-1.5 text-xs"
                    style={{ backgroundColor: 'var(--zcanopy-accent-gold)', color: 'var(--zcanopy-card-brown)' }}
                    title="Remove area"
                  >
                    {area} ×
                  </button>
                ))}
              </div>
            )}
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium" style={{ color: 'var(--zcanopy-muted)' }}>Business registration number (optional)</span>
              <input className={inputClass} value={registrationNumber} onChange={(e) => setRegistrationNumber(e.target.value)} />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium" style={{ color: 'var(--zcanopy-muted)' }}>Business or brand name</span>
              <input className={inputClass} value={brandName} onChange={(e) => setBrandName(e.target.value)} />
            </label>
            <p className="text-xs" style={{ color: 'var(--zcanopy-muted)' }}>
              Operating areas are part of the guided review. Listing locations are saved with each property you create.
            </p>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h3 className="text-lg font-semibold" style={{ color: 'var(--zcanopy-card-brown)' }}>Verify your contacts</h3>
            <p className="text-sm" style={{ color: 'var(--zcanopy-muted)' }}>
              Confirmation codes for {email || 'your email'} and {phoneNumber || 'your phone number'}.
            </p>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium" style={{ color: 'var(--zcanopy-muted)' }}>Email code</span>
              <input className={inputClass} value={emailCode} onChange={(e) => setEmailCode(e.target.value)} inputMode="numeric" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium" style={{ color: 'var(--zcanopy-muted)' }}>Phone code</span>
              <input className={inputClass} value={phoneCode} onChange={(e) => setPhoneCode(e.target.value)} inputMode="numeric" />
            </label>
            <p className="text-xs" style={{ color: 'var(--zcanopy-muted)' }}>
              Your customer sign-in already verified these contacts. These codes are a review step only; no separate broker OTP is sent.
            </p>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h3 className="text-lg font-semibold" style={{ color: 'var(--zcanopy-card-brown)' }}>Complete your KYC</h3>
            <p className="text-sm" style={{ color: 'var(--zcanopy-muted)' }}>
              This verifies you as a broker before listings go live.
            </p>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium" style={{ color: 'var(--zcanopy-muted)' }}>Document type</span>
              <select className={inputClass} value={documentType} onChange={(e) => setDocumentType(e.target.value)}>
                <option>National ID</option>
                <option>Passport</option>
                <option>Driving licence</option>
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium" style={{ color: 'var(--zcanopy-muted)' }}>Document number</span>
              <input className={inputClass} value={idNumber} onChange={(e) => setIdNumber(e.target.value)} />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium" style={{ color: 'var(--zcanopy-muted)' }}>Document photos (up to two)</span>
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => setIdFiles(Array.from(e.target.files || []).slice(0, 2))}
                className={inputClass}
              />
            </label>
            {idFiles.length > 0 && (
              <ul className="space-y-1 text-xs" style={{ color: 'var(--zcanopy-muted)' }}>
                {idFiles.map((file) => <li key={file.name}>{file.name}</li>)}
              </ul>
            )}
            <p className="text-xs" style={{ color: 'var(--zcanopy-muted)' }}>
              Selected document type is shown for review; the document number and photos are saved with your broker profile.
            </p>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <h3 className="text-lg font-semibold" style={{ color: 'var(--zcanopy-card-brown)' }}>Choose your plan</h3>
            <p className="text-sm" style={{ color: 'var(--zcanopy-muted)' }}>
              Your account starts on the ZCanopy starter tier. Pick another tier if you want more visibility.
            </p>
            <div className="space-y-3">
              {PLANS.map((plan) => {
                const selected = selectedTier === plan.name;
                return (
                  <button
                    key={plan.name}
                    type="button"
                    onClick={() => setSelectedTier(plan.name)}
                    className="flex w-full items-center justify-between rounded-xl border p-4 text-left transition-colors"
                    style={{
                      borderColor: selected ? 'var(--zcanopy-primary)' : 'var(--zcanopy-border)',
                      backgroundColor: selected ? 'var(--zcanopy-accent-gold)' : 'transparent',
                    }}
                  >
                    <span>
                      <span className="block text-sm font-bold" style={{ color: 'var(--zcanopy-card-brown)' }}>{plan.name}</span>
                      <span className="mt-1 block text-xs" style={{ color: 'var(--zcanopy-muted)' }}>{plan.body}</span>
                    </span>
                    <span className="ml-4 shrink-0 text-xs font-semibold" style={{ color: 'var(--zcanopy-card-brown)' }}>
                      {plan.price}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="text-xs" style={{ color: 'var(--zcanopy-muted)' }}>
              Plan choice is a preview during upgrade. Paid tiers can be enabled from the broker console when available.
            </p>
          </div>
        )}

        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
        {notice && !error && <p className="mt-4 text-sm" style={{ color: 'var(--zcanopy-primary)' }}>{notice}</p>}

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button type="button" onClick={handleContinue} disabled={busy} className={buttonClass} style={{ backgroundColor: 'var(--zcanopy-primary)' }}>
            {busy
              ? 'Creating broker account...'
              : step === 4
                ? 'Finish upgrade'
                : step === 0
                  ? 'Confirm details'
                  : 'Continue'}
          </button>
          {step > 0 && (
            <button
              type="button"
              onClick={() => { setStep(step - 1); setError(''); setNotice(''); }}
              className={secondaryButtonClass}
              style={{ color: 'var(--zcanopy-card-brown)' }}
            >
              Back
            </button>
          )}
          <Link href="/customer?view=broker-workspace" className="text-xs font-semibold underline-offset-4 hover:underline" style={{ color: 'var(--zcanopy-primary)' }}>
            Already a broker? Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
