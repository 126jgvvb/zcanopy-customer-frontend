'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { validateSession, getSessionId, clearSession, ensureAnonymousSession } from '@/lib/api';
import { devLog } from '@/lib/devLog';

const PUBLIC_PATHS = new Set(['/', '/login', '/customer', '/customer/signup', '/customer/verify', '/brokers/signup', '/brokers/verify', '/brokers/welcome', '/about', '/help', '/privacy', '/account-deletion', '/terms', '/refund-policy', '/payments', '/properties', '/properties/[id]', '/reels']);

const CUSTOMER_PATHS = new Set([
  '/customer/transactions',
  '/customer/messages',
  '/customer/notifications',
  '/customer/profile',
  '/customer/favorites',
  '/customer/bookings',
  '/customer/find-booking',
  '/customer/upgrade',
  '/properties/favorites',
  '/bookings/retrieve',
  '/bookings/find',
]);

interface SessionGateProps {
  children: React.ReactNode;
}

/** Public pages are known from the URL alone — no session lookup needed. */
function isPublicPath(pathname: string) {
  return (
    PUBLIC_PATHS.has(pathname) ||
    pathname.startsWith('/properties') ||
    pathname.startsWith('/api/')
  );
}

/**
 * Public pages that are safe to render on the server (no browser-only hooks).
 * Legal pages are included so their text is part of the prerendered HTML —
 * crawlers and app-store reviewers that do not run JavaScript still see it.
 * Other public pages keep the previous client-only behaviour.
 */
const SERVER_RENDERED_PATHS = new Set(['/privacy', '/account-deletion', '/terms', '/refund-policy']);

export default function SessionGate({ children }: SessionGateProps) {
  const router = useRouter();
  const pathname = usePathname();
  const renderOnServer = SERVER_RENDERED_PATHS.has(pathname);
  const [ready, setReady] = useState(renderOnServer);
  const [valid, setValid] = useState<boolean | null>(renderOnServer ? true : null);

  useEffect(() => {
    const isPublic = isPublicPath(pathname);
    const isCustomerPath = CUSTOMER_PATHS.has(pathname);

    devLog('[SessionGate] pathname:', pathname, 'isPublic:', isPublic, 'isCustomerPath:', isCustomerPath, 'hasSessionId:', !!getSessionId());

    let cancelled = false;
    (async () => {
      // For public paths, set valid immediately regardless of session
      if (isPublic) {
        devLog('[SessionGate] Public path, setting valid=true immediately');
        setValid(true);
        setReady(true);
        return;
      }

      // Only try to get session for non-public paths
      if (!getSessionId()) {
        devLog('[SessionGate] No session ID, calling ensureAnonymousSession...');
        try {
          await ensureAnonymousSession();
        } catch (e) {
          devLog('[SessionGate] ensureAnonymousSession failed:', e);
        }
        if (cancelled) return;
        devLog('[SessionGate] ensureAnonymousSession done, sessionId:', getSessionId());
      }

      // Validate session for customer paths
      if (isCustomerPath) {
        const result = await validateSession();
        if (cancelled) return;
        if (!result || !result.valid || result.type !== 'customer') {
          clearSession();
          setValid(false);
        } else {
          setValid(true);
        }
        setReady(true);
        return;
      }

      const result = await validateSession();
      if (cancelled) return;
      if (!result || !result.valid) {
        clearSession();
        setValid(false);
      } else {
        setValid(true);
      }
      setReady(true);
    })();

    return () => {
      cancelled = true;
    };
  }, [pathname, router]);

  useEffect(() => {
    if (ready && valid === false) {
      const isCustomerPath = CUSTOMER_PATHS.has(pathname);
      // Only redirect for actual customer-only paths, not public pages like /properties
      if (isCustomerPath) {
        const redirectTo = '/customer';
        devLog('[SessionGate] Redirecting to customer login from:', pathname);
        router.replace(`${redirectTo}?from=${encodeURIComponent(pathname)}`);
      } else {
        devLog('[SessionGate] Not redirecting for public path:', pathname);
      }
    }
  }, [ready, valid, pathname, router]);

  if (!ready) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-gray-200 border-t-[var(--zcanopy-primary)]" />
      </div>
    );
  }

  if (valid === false) {
    return null;
  }

  return <>{children}</>;
}
