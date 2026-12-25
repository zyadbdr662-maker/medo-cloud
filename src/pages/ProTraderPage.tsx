import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ProTraderSuiteShell } from '../components/pro-trader/ProTraderSuiteShell';
import { SuiteEntryGate } from '../components/SuiteEntryGate';
import { TenantIsolationService } from '../services/tenantIsolationService';
import { useActiveBranch } from '../hooks/useActiveBranch';

export default function ProTraderPage() {
  const [searchParams] = useSearchParams();
  const { activeSlug } = useActiveBranch();
  const [resolvedSlug, setResolvedSlug] = useState<string>('');

  const storedTenant =
    typeof window !== 'undefined'
      ? (() => {
          try {
            return (
              localStorage.getItem('activeTenantSlug') ||
              sessionStorage.getItem('activeTenantSlug') ||
              localStorage.getItem('medo_last_tenant') ||
              ''
            );
          } catch {
            return '';
          }
        })()
      : '';

  const contextSlug =
    (activeSlug && activeSlug !== 'medo-tech' ? activeSlug : '') ||
    TenantIsolationService.getActiveTenant() ||
    '';

  const tenantSlug = (
    resolvedSlug ||
    searchParams.get('tenant') ||
    contextSlug ||
    storedTenant ||
    ''
  )
    .trim()
    .toLowerCase();

  if (!tenantSlug) {
    return (
      <SuiteEntryGate
        suiteType="pro_trader"
        onAuthenticated={(slug) => setResolvedSlug(slug)}
      />
    );
  }

  return <ProTraderSuiteShell tenantSlug={tenantSlug} />;
}
