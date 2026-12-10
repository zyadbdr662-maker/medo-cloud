import React, { useState, useEffect } from "react";
import { supabase } from "../../lib/supabaseClient";

export default function PharmacySettings({ activeSlug }: { activeSlug: string }) {
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [formData, setFormData] = useState({
    pharmacy_name: "",
    phone: "",
    address: "",
    tax_number: "",
    footer_note: "",
  });

  useEffect(() => {
    const fetchSettings = async () => {
      const localFooter =
        typeof window !== "undefined" ? localStorage.getItem(`medo_pharmacy_footer_${activeSlug}`) || "" : "";

      const { data } = await supabase
        .from("pharmacy_settings")
        .select("*")
        .eq("tenant_slug", activeSlug)
        .maybeSingle();

      if (data) {
        setFormData({
          pharmacy_name: data.pharmacy_name || "",
          phone: data.phone || "",
          address: data.address || "",
          tax_number: data.tax_number || "",
          footer_note: data.footer_note || localFooter,
        });
      } else if (localFooter) {
        setFormData((prev) => ({ ...prev, footer_note: localFooter }));
      }
    };
    fetchSettings();
  }, [activeSlug]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setStatusMessage(null);

    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(`medo_pharmacy_footer_${activeSlug}`, formData.footer_note || "");
      } catch {
        // Ignore storage errors
      }
    }

    const corePayload = {
      tenant_slug: activeSlug,
      pharmacy_name: formData.pharmacy_name,
      phone: formData.phone || null,
      address: formData.address || null,
      tax_number: formData.tax_number || null,
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase
      .from("pharmacy_settings")
      .upsert(corePayload, { onConflict: "tenant_slug" });

    setLoading(false);
    if (error) {
      setStatusMessage({ type: "error", text: `خطأ في الحفظ: ${error.message}` });
    } else {
      setStatusMessage({ type: "success", text: "تم حفظ إعدادات المنشأة بنجاح" });
    }
  };

  return (
    <div className="p-6 text-white" dir="rtl">
      <h2 className="text-xl font-bold mb-4 text-[#C9A227]">إعدادات المنشأة</h2>

      {statusMessage && (
        <div
          className={`mb-4 max-w-lg rounded-lg border px-4 py-2.5 text-sm font-medium ${
            statusMessage.type === "success"
              ? "bg-emerald-500/15 border-emerald-500/50 text-emerald-200"
              : "bg-red-500/15 border-red-500/50 text-red-200"
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-4 max-w-lg">
        <div>
          <label className="block mb-1 text-sm">اسم المنشأة</label>
          <input
            type="text"
            value={formData.pharmacy_name}
            onChange={(e) => setFormData({ ...formData, pharmacy_name: e.target.value })}
            className="w-full p-2 bg-[#0A192F] rounded border border-[#1E3A8A] focus:outline-none focus:border-[#C9A227]"
          />
        </div>
        <div>
          <label className="block mb-1 text-sm">رقم الهاتف</label>
          <input
            type="text"
            value={formData.phone}
            onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
            className="w-full p-2 bg-[#0A192F] rounded border border-[#1E3A8A] focus:outline-none focus:border-[#C9A227]"
          />
        </div>
        <div>
          <label className="block mb-1 text-sm">العنوان</label>
          <input
            type="text"
            value={formData.address}
            onChange={(e) => setFormData({ ...formData, address: e.target.value })}
            className="w-full p-2 bg-[#0A192F] rounded border border-[#1E3A8A] focus:outline-none focus:border-[#C9A227]"
          />
        </div>
        <div>
          <label className="block mb-1 text-sm">الرقم الضريبي</label>
          <input
            type="text"
            value={formData.tax_number}
            onChange={(e) => setFormData({ ...formData, tax_number: e.target.value })}
            className="w-full p-2 bg-[#0A192F] rounded border border-[#1E3A8A] focus:outline-none focus:border-[#C9A227]"
          />
        </div>
        <div>
          <label className="block mb-1 text-sm">تذييل الفاتورة (ملاحظات)</label>
          <textarea
            value={formData.footer_note}
            onChange={(e) => setFormData({ ...formData, footer_note: e.target.value })}
            className="w-full p-2 bg-[#0A192F] rounded border border-[#1E3A8A] focus:outline-none focus:border-[#C9A227]"
            rows={3}
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] px-6 py-2 rounded font-bold disabled:opacity-50"
        >
          {loading ? "جاري الحفظ..." : "حفظ الإعدادات"}
        </button>
      </form>
    </div>
  );
}
