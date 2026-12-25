import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { QatFarmingSuiteShell } from '../components/qat-farm/QatFarmingSuiteShell';
import { SuiteEntryGate } from '../components/SuiteEntryGate';
import { TenantIsolationService } from '../services/tenantIsolationService';
import { useActiveBranch } from '../hooks/useActiveBranch';

export default function QatFarmPage() {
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
        suiteType="qat_farmer"
        onAuthenticated={(slug) => setResolvedSlug(slug)}
      />
    );
  }

  return <QatFarmingSuiteShell tenantSlug={tenantSlug} />;
}
