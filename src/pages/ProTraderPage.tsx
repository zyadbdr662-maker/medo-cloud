import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ProTraderSuiteShell } from '../components/pro-trader/ProTraderSuiteShell';
import { SuiteEntryGate } from '../components/SuiteEntryGate';

export default function ProTraderPage() {
  const [searchParams] = useSearchParams();

  const resolveInitialSlug = (): string => {
    const urlTenant = (searchParams.get('tenant') || searchParams.get('client') || '')
      .trim()
      .toLowerCase();
    if (urlTenant) return urlTenant;
    if (typeof window === 'undefined') return '';
    try {
      const stored = (
        localStorage.getItem('pro_trader_activeTenantSlug') ||
        sessionStorage.getItem('pro_trader_activeTenantSlug') ||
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
        localStorage.setItem('pro_trader_activeTenantSlug', urlTenant);
        sessionStorage.setItem('pro_trader_activeTenantSlug', urlTenant);
        localStorage.setItem('pro_trader_authenticated', '1');
        sessionStorage.setItem('pro_trader_authenticated', '1');
        setTenantSlug(urlTenant);
      }
      if (urlBranch) {
        localStorage.setItem('pro_trader_activeBranchId', urlBranch);
        sessionStorage.setItem('pro_trader_activeBranchId', urlBranch);
      }
    } catch {
      // ignore storage errors
    }
  }, [searchParams, urlBranch]);

  useEffect(() => {
    const handleCleared = () => setTenantSlug('');
    window.addEventListener('medo:pro_trader_session_cleared', handleCleared);
    return () => {
      window.removeEventListener('medo:pro_trader_session_cleared', handleCleared);
    };
  }, []);

  if (!tenantSlug) {
    return (
      <SuiteEntryGate
        suiteType="pro_trader"
        onAuthenticated={(slug) => {
          const clean = slug.trim().toLowerCase();
          setTenantSlug(clean);
          try {
            localStorage.setItem('pro_trader_activeTenantSlug', clean);
            sessionStorage.setItem('pro_trader_activeTenantSlug', clean);
            localStorage.setItem('pro_trader_authenticated', '1');
            sessionStorage.setItem('pro_trader_authenticated', '1');
          } catch {
            // ignore storage errors
          }
        }}
      />
    );
  }

  return <ProTraderSuiteShell tenantSlug={tenantSlug} />;
}
