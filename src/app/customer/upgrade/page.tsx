'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import CustomerBrokerUpgradeContent from './broker-upgrade-form';

export default function CustomerUpgradePage() {
  const router = useRouter();

  useEffect(() => {
    // The portal resolves the customer JWT from storage/cookies. Send direct
    // visitors there with the matching tab selected.
    router.replace('/customer?view=upgrade');
  }, [router]);

  return <CustomerBrokerUpgradeContent />;
}
