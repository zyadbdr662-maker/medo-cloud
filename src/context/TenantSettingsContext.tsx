import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { SystemSettings } from "../types/erp";
import { DEFAULT_SYSTEM_SETTINGS } from "../services/erpStorage";
import { TenantIsolationService } from "../services/tenantIsolationService";

export interface TenantCloudSettings extends SystemSettings {
  tenantSlug: string;
  updatedAt?: string;
}

interface TenantSettingsContextValue {
  activeSlug: string;
  settings: TenantCloudSettings;
  isLoading: boolean;
  isSaving: boolean;
  cloudError: string | null;
  refreshSettings: () => Promise<TenantCloudSettings | null>;
  saveSettings: (
    nextSettings: Partial<SystemSettings>
  ) => Promise<{ success: boolean; data?: TenantCloudSettings; error?: string }>;
}

const TenantSettingsContext = createContext<TenantSettingsContextValue | undefined>(undefined);

function resolveCurrentTenantSlug(): string {
  try {
    const fromService =
      TenantIsolationService.resolveActiveTenant() || TenantIsolationService.getActiveTenant();
    if (fromService && fromService.trim()) return fromService.trim().toLowerCase();
  } catch {
    // ignore
  }
  if (typeof window !== "undefined") {
    return (localStorage.getItem("medo_active_tenant_slug") || "al-slam-con").trim().toLowerCase();
  }
  return "al-slam-con";
}

function readLocalSettingsFallback(slug: string): Partial<SystemSettings> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(`medo_tenant_settings_${slug}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      const { _savedAt, ...clean } = parsed;
      return clean;
    }
  } catch {
    // ignore
  }
  return {};
}

export const TenantSettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeSlug, setActiveSlug] = useState<string>(() => resolveCurrentTenantSlug());
  const [settings, setSettings] = useState<TenantCloudSettings>(() => {
    const slug = resolveCurrentTenantSlug();
    return {
      ...DEFAULT_SYSTEM_SETTINGS,
      ...readLocalSettingsFallback(slug),
      tenantSlug: slug,
    };
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [cloudError, setCloudError] = useState<string | null>(null);

  const refreshSettings = useCallback(async (): Promise<TenantCloudSettings | null> => {
    const slug = resolveCurrentTenantSlug();
    setActiveSlug(slug);
    setIsLoading(true);
    setCloudError(null);

    try {
      const [tenantRes, stateRes] = await Promise.all([
        supabase
          .from("tenants")
          .select("tenant_slug, name_ar, name_en, phone, email, address, updated_at")
          .eq("tenant_slug", slug)
          .maybeSingle(),
        supabase
          .from("tenant_states")
          .select("state_data, updated_at")
          .eq("tenant_slug", slug)
          .maybeSingle(),
      ]);

      if (tenantRes.error) {
        console.error("[TenantSettingsContext] tenants fetch error:", tenantRes.error);
      }
      if (stateRes.error) {
        console.error("[TenantSettingsContext] tenant_states fetch error:", stateRes.error);
      }

      const tenantRow: any = !tenantRes.error && tenantRes.data ? tenantRes.data : null;
      const cloudStateSettings: Partial<SystemSettings> | null =
        !stateRes.error && stateRes.data?.state_data?.systemSettings
          ? stateRes.data.state_data.systemSettings
          : null;

      let resolved: TenantCloudSettings;

      if (tenantRow || cloudStateSettings) {
        resolved = {
          ...DEFAULT_SYSTEM_SETTINGS,
          ...(cloudStateSettings || {}),
          companyNameAr:
            tenantRow?.name_ar || cloudStateSettings?.companyNameAr || DEFAULT_SYSTEM_SETTINGS.companyNameAr,
          companyNameEn:
            tenantRow?.name_en || cloudStateSettings?.companyNameEn || DEFAULT_SYSTEM_SETTINGS.companyNameEn,
          phone: tenantRow?.phone ?? cloudStateSettings?.phone ?? DEFAULT_SYSTEM_SETTINGS.phone,
          email: tenantRow?.email ?? cloudStateSettings?.email ?? DEFAULT_SYSTEM_SETTINGS.email,
          address: tenantRow?.address ?? cloudStateSettings?.address ?? DEFAULT_SYSTEM_SETTINGS.address,
          tenantSlug: slug,
          updatedAt: tenantRow?.updated_at || stateRes.data?.updated_at || new Date().toISOString(),
        };

        try {
          localStorage.setItem(
            `medo_tenant_settings_${slug}`,
            JSON.stringify({ ...resolved, _savedAt: resolved.updatedAt })
          );
          if (resolved.companyNameAr) {
            localStorage.setItem("medo_active_tenant_name", resolved.companyNameAr);
          }
        } catch {
          // ignore storage quota errors
        }
      } else {
        const localFallback = readLocalSettingsFallback(slug);
        resolved = {
          ...DEFAULT_SYSTEM_SETTINGS,
          ...localFallback,
          tenantSlug: slug,
        };
      }

      setSettings(resolved);
      return resolved;
    } catch (err: any) {
      console.error("[TenantSettingsContext] Unexpected refresh error:", err);
      setCloudError(err?.message || "تعذر جلب إعدادات المنشأة من السحابة");
      const localFallback = readLocalSettingsFallback(slug);
      const fallbackSettings: TenantCloudSettings = {
        ...DEFAULT_SYSTEM_SETTINGS,
        ...localFallback,
        tenantSlug: slug,
      };
      setSettings(fallbackSettings);
      return fallbackSettings;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const saveSettings = useCallback(
    async (
      nextSettings: Partial<SystemSettings>
    ): Promise<{ success: boolean; data?: TenantCloudSettings; error?: string }> => {
      const slug = resolveCurrentTenantSlug();
      const savedAt = new Date().toISOString();
      const merged: TenantCloudSettings = {
        ...settings,
        ...nextSettings,
        tenantSlug: slug,
        updatedAt: savedAt,
      };

      setIsSaving(true);
      setCloudError(null);

      try {
        // 1. الحفظ المباشر أولاً في جدول tenants
        const { data: tenantData, error: tenantError } = await supabase
          .from("tenants")
          .upsert(
            {
              tenant_slug: slug,
              name_ar: merged.companyNameAr,
              name_en: merged.companyNameEn,
              phone: merged.phone,
              email: merged.email,
              address: merged.address,
              updated_at: savedAt,
            },
            { onConflict: "tenant_slug" }
          )
          .select("tenant_slug");

        if (tenantError) {
          console.error("[TenantSettingsContext] tenants upsert error:", tenantError);
          setCloudError(tenantError.message);
          return { success: false, error: tenantError.message };
        }
        if (!tenantData || tenantData.length === 0) {
          const msg = "لم يتم تأكيد الحفظ في جدول tenants";
          console.error("[TenantSettingsContext]", msg);
          setCloudError(msg);
          return { success: false, error: msg };
        }

        // 2. مزامنة بقية الإعدادات في tenant_states
        const { data: existingStateRow } = await supabase
          .from("tenant_states")
          .select("state_data")
          .eq("tenant_slug", slug)
          .maybeSingle();

        const nextStateData = {
          ...(existingStateRow?.state_data && typeof existingStateRow.state_data === "object"
            ? existingStateRow.state_data
            : {}),
          systemSettings: merged,
        };

        const { error: stateError } = await supabase
          .from("tenant_states")
          .upsert(
            {
              tenant_slug: slug,
              state_data: nextStateData,
              updated_at: savedAt,
            },
            { onConflict: "tenant_slug" }
          )
          .select("tenant_slug");

        if (stateError) {
          console.error("[TenantSettingsContext] tenant_states upsert error:", stateError);
        }

        // 3. تحديث الحالة والذاكرة المحلية بعد نجاح السحابة
        setSettings(merged);
        try {
          localStorage.setItem(
            `medo_tenant_settings_${slug}`,
            JSON.stringify({ ...merged, _savedAt: savedAt })
          );
          if (merged.companyNameAr?.trim()) {
            localStorage.setItem("medo_active_tenant_name", merged.companyNameAr.trim());
          }
        } catch {
          // ignore
        }

        return { success: true, data: merged };
      } catch (err: any) {
        console.error("[TenantSettingsContext] Save exception:", err);
        const msg = err?.message || "خطأ غير متوقع أثناء حفظ الإعدادات";
        setCloudError(msg);
        return { success: false, error: msg };
      } finally {
        setIsSaving(false);
      }
    },
    [settings]
  );

  useEffect(() => {
    void refreshSettings();

    const handleTenantSwitch = () => {
      void refreshSettings();
    };
    window.addEventListener("tenant_switched", handleTenantSwitch);
    return () => {
      window.removeEventListener("tenant_switched", handleTenantSwitch);
    };
  }, [refreshSettings]);

  return (
    <TenantSettingsContext.Provider
      value={{
        activeSlug,
        settings,
        isLoading,
        isSaving,
        cloudError,
        refreshSettings,
        saveSettings,
      }}
    >
      {children}
    </TenantSettingsContext.Provider>
  );
};

export function useTenantSettings(): TenantSettingsContextValue {
  const ctx = useContext(TenantSettingsContext);
  if (!ctx) {
    throw new Error("useTenantSettings must be used inside TenantSettingsProvider");
  }
  return ctx;
}
