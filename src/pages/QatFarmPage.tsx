import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { QatFarmingSuiteShell } from '../components/qat-farm/QatFarmingSuiteShell';
import { SuiteEntryGate } from '../components/SuiteEntryGate';

export default function QatFarmPage() {
  const [searchParams] = useSearchParams();

  const resolveInitialSlug = (): string => {
    const urlTenant = (searchParams.get('tenant') || searchParams.get('client') || '')
      .trim()
      .toLowerCase();
    if (urlTenant) return urlTenant;
    if (typeof window === 'undefined') return '';
    try {
      const stored = (
        localStorage.getItem('qat_farmer_activeTenantSlug') ||
        sessionStorage.getItem('qat_farmer_activeTenantSlug') ||
        ''
      )
        .trim()
        .toLowerCase();
      return stored && stored !== 'medo-tech' ? stored : '';
    } catch {
      return '';
    }
  };

  const [tenantSlug, setTenantSlug] = useState<string>(resolveInitialSlug);
  const urlBranch = (searchParams.get('branch') || '').trim();

  useEffect(() => {
    const urlTenant = (searchParams.get('tenant') || searchParams.get('client') || '')
      .trim()
      .toLowerCase();
    try {
      if (urlTenant) {
        localStorage.setItem('qat_farmer_activeTenantSlug', urlTenant);
        sessionStorage.setItem('qat_farmer_activeTenantSlug', urlTenant);
        localStorage.setItem('qat_farmer_authenticated', '1');
        sessionStorage.setItem('qat_farmer_authenticated', '1');
        setTenantSlug(urlTenant);
      }
      if (urlBranch) {
        localStorage.setItem('qat_farmer_activeBranchId', urlBranch);
        sessionStorage.setItem('qat_farmer_activeBranchId', urlBranch);
      }
    } catch {
      // ignore storage errors
    }
  }, [searchParams, urlBranch]);

  useEffect(() => {
    const handleCleared = () => setTenantSlug('');
    window.addEventListener('medo:qat_farmer_session_cleared', handleCleared);
    return () => {
      window.removeEventListener('medo:qat_farmer_session_cleared', handleCleared);
    };
  }, []);

  if (!tenantSlug) {
    return (
      <SuiteEntryGate
        suiteType="qat_farmer"
        onAuthenticated={(slug) => {
          const clean = slug.trim().toLowerCase();
          setTenantSlug(clean);
          try {
            localStorage.setItem('qat_farmer_activeTenantSlug', clean);
            sessionStorage.setItem('qat_farmer_activeTenantSlug', clean);
            localStorage.setItem('qat_farmer_authenticated', '1');
            sessionStorage.setItem('qat_farmer_authenticated', '1');
          } catch {
            // ignore storage errors
          }
        }}
      />
    );
  }

  return <QatFarmingSuiteShell tenantSlug={tenantSlug} />;
}
