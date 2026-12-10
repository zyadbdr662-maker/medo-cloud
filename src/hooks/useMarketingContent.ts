import { useState, useEffect } from "react";
// Import Supabase client if configured in project, otherwise use safe fallback mock storage
import { supabase } from "../lib/supabaseClient";

export function useMarketingContent(key: string, fallbackAr: string, fallbackEn?: string) {
  const [contentAr, setContentAr] = useState<string>(fallbackAr);
  const [contentEn, setContentEn] = useState<string>(fallbackEn || fallbackAr);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let isMounted = true;
    async function fetchContent() {
      try {
        if (!supabase) {
          if (isMounted) {
            setContentAr(fallbackAr);
            setContentEn(fallbackEn || fallbackAr);
            setLoading(false);
          }
          return;
        }

        const { data, error } = await supabase
          .from("marketing_content")
          .select("value_ar, value_en")
          .eq("key", key)
          .maybeSingle();

        if (error || !data) {
          if (isMounted) {
            setContentAr(fallbackAr);
            setContentEn(fallbackEn || fallbackAr);
          }
        } else {
          if (isMounted) {
            setContentAr(data.value_ar || fallbackAr);
            setContentEn(data.value_en || fallbackEn || fallbackAr);
          }
        }
      } catch (err) {
        if (isMounted) {
          setContentAr(fallbackAr);
          setContentEn(fallbackEn || fallbackAr);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    fetchContent();

    return () => {
      isMounted = false;
    };
  }, [key, fallbackAr, fallbackEn]);

  return { contentAr, contentEn, loading };
}
